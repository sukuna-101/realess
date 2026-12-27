import Foundation
import AVFoundation
import MediaPlayer
import UIKit
import Capacitor

/**
 * NEXUS MEDIA — iOS Playback Plugin (Now Playing + Remote Commands + App Group WidgetKit sync):
 * - AVAudioSession background playback (AirPlay + Bluetooth A2DP)
 * - Full Lock Screen & Control Center card (title, artist, album, sampled artwork, progress)
 * - Lightweight positionOnly ticks to preserve artwork and avoid IPC churn
 * - Dominant color extraction cached per cover URL for WidgetKit dynamic styling
 * - Real MPRemoteCommandCenter handlers relaying back to JS single source of truth
 */
@objc(NexusPlaybackPlugin)
public class NexusPlaybackPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "NexusPlaybackPlugin"
    public let jsName = "NexusPlayback"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "updatePlaybackState", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "refreshWidgets", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "isIgnoringBatteryOptimizations", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "requestBatteryOptimizationExemption", returnType: CAPPluginReturnPromise)
    ]

    private static let appGroupIdentifier = "group.app.nexusmedia.local"
    private var lastArtworkUrl: String?
    private var lastArtwork: MPMediaItemArtwork?
    private var lastAccentHex: String = "#8B5CF6"
    private var commandsRegistered = false

    public override func load() {
        super.load()
        configureAudioSession()
        registerRemoteCommands()
    }

    private func configureAudioSession() {
        do {
            let session = AVAudioSession.sharedInstance()
            try session.setCategory(.playback, mode: .default, options: [.allowAirPlay, .allowBluetoothA2DP])
            try session.setActive(true)
        } catch {
            // Do not crash WebView if audio session is temporarily busy
        }
    }

    private func registerRemoteCommands() {
        guard !commandsRegistered else { return }
        commandsRegistered = true
        let center = MPRemoteCommandCenter.shared()

        center.playCommand.isEnabled = true
        center.playCommand.addTarget { [weak self] _ in
            self?.notifyListeners("mediaAction", data: ["action": "play"], retainUntilConsumed: true)
            return .success
        }

        center.pauseCommand.isEnabled = true
        center.pauseCommand.addTarget { [weak self] _ in
            self?.notifyListeners("mediaAction", data: ["action": "pause"], retainUntilConsumed: true)
            return .success
        }

        center.togglePlayPauseCommand.isEnabled = true
        center.togglePlayPauseCommand.addTarget { [weak self] _ in
            self?.notifyListeners("mediaAction", data: ["action": "toggle"], retainUntilConsumed: true)
            return .success
        }

        center.nextTrackCommand.isEnabled = true
        center.nextTrackCommand.addTarget { [weak self] _ in
            self?.notifyListeners("mediaAction", data: ["action": "next"], retainUntilConsumed: true)
            return .success
        }

        center.previousTrackCommand.isEnabled = true
        center.previousTrackCommand.addTarget { [weak self] _ in
            self?.notifyListeners("mediaAction", data: ["action": "prev"], retainUntilConsumed: true)
            return .success
        }

        center.changePlaybackPositionCommand.isEnabled = true
        center.changePlaybackPositionCommand.addTarget { [weak self] event in
            guard let posEvent = event as? MPChangePlaybackPositionCommandEvent else {
                return .commandFailed
            }
            self?.notifyListeners(
                "mediaAction",
                data: ["action": "seek", "value": posEvent.positionTime],
                retainUntilConsumed: true
            )
            return .success
        }

        center.likeCommand.isEnabled = true
        center.likeCommand.localizedTitle = "Favoritar"
        center.likeCommand.addTarget { [weak self] _ in
            self?.notifyListeners("mediaAction", data: ["action": "like"], retainUntilConsumed: true)
            return .success
        }
    }

    private func extractDominantHex(from image: UIImage) -> String {
        let size = CGSize(width: 12, height: 12)
        UIGraphicsBeginImageContextWithOptions(size, true, 1.0)
        image.draw(in: CGRect(origin: .zero, size: size))
        let thumb = UIGraphicsGetImageFromCurrentImageContext()
        UIGraphicsEndImageContext()
        guard let cg = thumb?.cgImage,
              let data = cg.dataProvider?.data,
              let ptr = CFDataGetBytePtr(data) else {
            return "#8B5CF6"
        }
        let bytesPerPixel = max(4, cg.bitsPerPixel / 8)
        let bytesPerRow = cg.bytesPerRow
        var rSum = 0.0, gSum = 0.0, bSum = 0.0, count = 0.0
        for y in 0..<cg.height {
            for x in 0..<cg.width {
                let offset = y * bytesPerRow + x * bytesPerPixel
                let r = Double(ptr[offset])
                let g = Double(ptr[offset + 1])
                let b = Double(ptr[offset + 2])
                let maxC = max(r, max(g, b))
                let minC = min(r, min(g, b))
                // Prefer vivid mid-tone pixels over pure black/white
                if maxC > 35 && minC < 235 {
                    let weight = 1.0 + (maxC - minC) / 255.0
                    rSum += r * weight
                    gSum += g * weight
                    bSum += b * weight
                    count += weight
                }
            }
        }
        if count <= 0 { return "#8B5CF6" }
        let r = Int(min(255, max(0, (rSum / count) * 0.72)))
        let g = Int(min(255, max(0, (gSum / count) * 0.72)))
        let b = Int(min(255, max(0, (bSum / count) * 0.72)))
        return String(format: "#%02X%02X%02X", r, g, b)
    }

    private func decodeArtwork(from urlString: String, completion: @escaping (MPMediaItemArtwork?, String) -> Void) {
        if urlString.isEmpty {
            completion(nil, "#8B5CF6")
            return
        }
        if urlString == lastArtworkUrl, let cached = lastArtwork {
            completion(cached, lastAccentHex)
            return
        }
        DispatchQueue.global(qos: .userInitiated).async { [weak self] in
            var image: UIImage?
            if urlString.hasPrefix("data:image/"),
               let comma = urlString.firstIndex(of: ",") {
                let b64 = String(urlString[urlString.index(after: comma)...])
                if b64.count < 8 * 1024 * 1024, let data = Data(base64Encoded: b64) {
                    image = UIImage(data: data)
                }
            } else if let url = URL(string: urlString),
                      (url.scheme == "http" || url.scheme == "https" || url.scheme == "file"),
                      let data = try? Data(contentsOf: url),
                      data.count < 6 * 1024 * 1024 {
                image = UIImage(data: data)
            }

            guard let rawImg = image else {
                completion(nil, "#8B5CF6")
                return
            }
            // Cap max dimension at 600px for crisp Lock Screen art with low memory footprint
            let maxSide: CGFloat = 600
            let scale = min(1.0, maxSide / max(rawImg.size.width, rawImg.size.height, 1))
            let targetSize = CGSize(width: rawImg.size.width * scale, height: rawImg.size.height * scale)
            let img: UIImage
            if scale < 1.0 {
                let renderer = UIGraphicsImageRenderer(size: targetSize)
                img = renderer.image { _ in rawImg.draw(in: CGRect(origin: .zero, size: targetSize)) }
            } else {
                img = rawImg
            }

            let hex = self?.extractDominantHex(from: img) ?? "#8B5CF6"
            let artwork = MPMediaItemArtwork(boundsSize: img.size) { _ in img }
            self?.lastArtworkUrl = urlString
            self?.lastArtwork = artwork
            self?.lastAccentHex = hex
            completion(artwork, hex)
        }
    }

    @objc func updatePlaybackState(_ call: CAPPluginCall) {
        let positionOnly = call.getBool("positionOnly") ?? false
        let defaults = UserDefaults(suiteName: Self.appGroupIdentifier) ?? UserDefaults.standard
        let title = call.getString("title") ?? defaults.string(forKey: "nexus_widget_title") ?? "NEXUS MEDIA"
        let artist = call.getString("artist") ?? defaults.string(forKey: "nexus_widget_artist") ?? ""
        let album = call.getString("album") ?? defaults.string(forKey: "nexus_widget_album") ?? ""
        let hasCoverKey = call.options.keys.contains("coverUrl")
        let coverUrl = hasCoverKey ? (call.getString("coverUrl") ?? "") : (lastArtworkUrl ?? "")
        let isPlaying = call.getBool("isPlaying") ?? defaults.bool(forKey: "nexus_widget_is_playing")
        let isFavorite = call.getBool("isFavorite") ?? defaults.bool(forKey: "nexus_widget_is_favorite")
        let positionSec = call.getDouble("positionSec") ?? 0
        let durationSec = call.getDouble("durationSec") ?? 0

        if isPlaying && !positionOnly {
            configureAudioSession()
        }

        defaults.set(title, forKey: "nexus_widget_title")
        defaults.set(artist, forKey: "nexus_widget_artist")
        defaults.set(album, forKey: "nexus_widget_album")
        defaults.set(isPlaying, forKey: "nexus_widget_is_playing")
        defaults.set(isFavorite, forKey: "nexus_widget_is_favorite")
        defaults.set(positionSec, forKey: "nexus_widget_position")
        defaults.set(durationSec, forKey: "nexus_widget_duration")
        defaults.set(lastAccentHex, forKey: "nexus_widget_accent_hex")

        DispatchQueue.main.async {
            var info: [String: Any] = MPNowPlayingInfoCenter.default().nowPlayingInfo ?? [:]
            if !positionOnly {
                info[MPMediaItemPropertyTitle] = title
                info[MPMediaItemPropertyArtist] = artist
                if !album.isEmpty {
                    info[MPMediaItemPropertyAlbumTitle] = album
                }
                if durationSec > 0 {
                    info[MPMediaItemPropertyPlaybackDuration] = durationSec
                }
                if let cached = self.lastArtwork, coverUrl == self.lastArtworkUrl {
                    info[MPMediaItemPropertyArtwork] = cached
                }
            }
            info[MPNowPlayingInfoPropertyElapsedPlaybackTime] = max(0, positionSec)
            info[MPNowPlayingInfoPropertyPlaybackRate] = isPlaying ? 1.0 : 0.0
            MPNowPlayingInfoCenter.default().nowPlayingInfo = info
            MPRemoteCommandCenter.shared().likeCommand.isActive = isFavorite
        }

        if hasCoverKey && !coverUrl.isEmpty && coverUrl != lastArtworkUrl {
            decodeArtwork(from: coverUrl) { artwork, hex in
                defaults.set(hex, forKey: "nexus_widget_accent_hex")
                guard let artwork = artwork else { return }
                DispatchQueue.main.async {
                    var info = MPNowPlayingInfoCenter.default().nowPlayingInfo ?? [:]
                    info[MPMediaItemPropertyArtwork] = artwork
                    MPNowPlayingInfoCenter.default().nowPlayingInfo = info
                }
            }
        }

        call.resolve()
    }

    @objc func refreshWidgets(_ call: CAPPluginCall) {
        call.resolve()
    }

    @objc func isIgnoringBatteryOptimizations(_ call: CAPPluginCall) {
        call.resolve(["ignoring": true])
    }

    @objc func requestBatteryOptimizationExemption(_ call: CAPPluginCall) {
        call.resolve(["requested": false, "alreadyIgnoring": true])
    }
}
