import Foundation
import AVFoundation
import MediaPlayer
import UIKit
import Capacitor

/**
 * NEXUS MEDIA Master 2.0 iOS Playback Plugin:
 * - AVAudioSession background playback (AirPlay + Bluetooth A2DP)
 * - Full Lock Screen & Control Center card (title, artist, album, artwork, progress)
 * - Real MPRemoteCommandCenter handlers (play/pause/toggle/next/prev/seek/like) relaying back to JS
 * - Shared App Group UserDefaults sync for optional WidgetKit & Live Activity / Dynamic Island extension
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

    private func decodeArtwork(from urlString: String, completion: @escaping (MPMediaItemArtwork?) -> Void) {
        if urlString.isEmpty {
            completion(nil)
            return
        }
        if urlString == lastArtworkUrl, let cached = lastArtwork {
            completion(cached)
            return
        }
        DispatchQueue.global(qos: .userInitiated).async { [weak self] in
            var image: UIImage?
            if urlString.hasPrefix("data:image/"),
               let comma = urlString.firstIndex(of: ",") {
                let b64 = String(urlString[urlString.index(after: comma)...])
                if let data = Data(base64Encoded: b64) {
                    image = UIImage(data: data)
                }
            } else if let url = URL(string: urlString),
                      (url.scheme == "http" || url.scheme == "https" || url.scheme == "file"),
                      let data = try? Data(contentsOf: url) {
                image = UIImage(data: data)
            }

            guard let img = image else {
                completion(nil)
                return
            }
            let artwork = MPMediaItemArtwork(boundsSize: img.size) { _ in img }
            self?.lastArtworkUrl = urlString
            self?.lastArtwork = artwork
            completion(artwork)
        }
    }

    @objc func updatePlaybackState(_ call: CAPPluginCall) {
        let title = call.getString("title") ?? "NEXUS MEDIA"
        let artist = call.getString("artist") ?? ""
        let album = call.getString("album") ?? ""
        let coverUrl = call.getString("coverUrl") ?? ""
        let isPlaying = call.getBool("isPlaying") ?? false
        let isFavorite = call.getBool("isFavorite") ?? false
        let positionSec = call.getDouble("positionSec") ?? 0
        let durationSec = call.getDouble("durationSec") ?? 0

        if isPlaying {
            configureAudioSession()
        }

        // Persist latest state for optional WidgetKit / Live Activity extension
        let defaults = UserDefaults(suiteName: Self.appGroupIdentifier) ?? UserDefaults.standard
        defaults.set(title, forKey: "nexus_widget_title")
        defaults.set(artist, forKey: "nexus_widget_artist")
        defaults.set(album, forKey: "nexus_widget_album")
        defaults.set(isPlaying, forKey: "nexus_widget_is_playing")
        defaults.set(isFavorite, forKey: "nexus_widget_is_favorite")
        defaults.set(positionSec, forKey: "nexus_widget_position")
        defaults.set(durationSec, forKey: "nexus_widget_duration")

        // Update Lock Screen / Control Center Now Playing card
        DispatchQueue.main.async {
            var info: [String: Any] = MPNowPlayingInfoCenter.default().nowPlayingInfo ?? [:]
            info[MPMediaItemPropertyTitle] = title
            info[MPMediaItemPropertyArtist] = artist
            if !album.isEmpty {
                info[MPMediaItemPropertyAlbumTitle] = album
            }
            if durationSec > 0 {
                info[MPMediaItemPropertyPlaybackDuration] = durationSec
            }
            info[MPNowPlayingInfoPropertyElapsedPlaybackTime] = max(0, positionSec)
            info[MPNowPlayingInfoPropertyPlaybackRate] = isPlaying ? 1.0 : 0.0
            if let cached = self.lastArtwork, coverUrl == self.lastArtworkUrl {
                info[MPMediaItemPropertyArtwork] = cached
            }
            MPNowPlayingInfoCenter.default().nowPlayingInfo = info
            MPRemoteCommandCenter.shared().likeCommand.isActive = isFavorite
        }

        if !coverUrl.isEmpty && coverUrl != lastArtworkUrl {
            decodeArtwork(from: coverUrl) { artwork in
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

    // iOS manages background audio via UIBackgroundModes ("audio"); no battery exemption prompt exists.
    @objc func isIgnoringBatteryOptimizations(_ call: CAPPluginCall) {
        call.resolve(["ignoring": true])
    }

    @objc func requestBatteryOptimizationExemption(_ call: CAPPluginCall) {
        call.resolve(["requested": false, "alreadyIgnoring": true])
    }
}
