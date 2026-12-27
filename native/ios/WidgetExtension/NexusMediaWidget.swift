import WidgetKit
import SwiftUI

/**
 * NEXUS MEDIA — WidgetKit Extension Template (iOS 16+)
 * Reads live metadata & dominant artwork accent color from shared App Group:
 *   group.app.nexusmedia.local
 *
 * NOTE: WidgetKit timelines are controlled by iOS battery budgets and do NOT support
 * continuous 60fps real-time progress animation. Real-time lock screen controls are
 * handled by MPNowPlayingInfoCenter & MPRemoteCommandCenter inside NexusPlaybackPlugin.swift.
 * Compiling a Widget Extension target requires Apple Developer signing & App Groups in Xcode.
 */
struct NexusWidgetEntry: TimelineEntry {
    let date: Date
    let title: String
    let artist: String
    let album: String
    let isPlaying: Bool
    let isFavorite: Bool
    let progress: Double
    let accentHex: String
}

private extension Color {
    init(nexusHex: String) {
        let cleaned = nexusHex.trimmingCharacters(in: CharacterSet.alphanumerics.inverted)
        var int: UInt64 = 0
        Scanner(string: cleaned).scanHexInt64(&int)
        let r, g, b: UInt64
        if cleaned.count == 6 {
            (r, g, b) = ((int >> 16) & 0xFF, (int >> 8) & 0xFF, int & 0xFF)
        } else {
            (r, g, b) = (139, 92, 246)
        }
        self.init(.sRGB, red: Double(r) / 255.0, green: Double(g) / 255.0, blue: Double(b) / 255.0, opacity: 1.0)
    }
}

struct NexusWidgetProvider: TimelineProvider {
    private let groupID = "group.app.nexusmedia.local"

    private func loadEntry() -> NexusWidgetEntry {
        let d = UserDefaults(suiteName: groupID) ?? UserDefaults.standard
        let pos = d.double(forKey: "nexus_widget_position")
        let dur = d.double(forKey: "nexus_widget_duration")
        let progress = dur > 0 ? min(max(pos / dur, 0), 1) : 0
        return NexusWidgetEntry(
            date: Date(),
            title: d.string(forKey: "nexus_widget_title") ?? "NEXUS MEDIA",
            artist: d.string(forKey: "nexus_widget_artist") ?? "Toque para ouvir",
            album: d.string(forKey: "nexus_widget_album") ?? "",
            isPlaying: d.bool(forKey: "nexus_widget_is_playing"),
            isFavorite: d.bool(forKey: "nexus_widget_is_favorite"),
            progress: progress,
            accentHex: d.string(forKey: "nexus_widget_accent_hex") ?? "#8B5CF6"
        )
    }

    func placeholder(in context: Context) -> NexusWidgetEntry {
        NexusWidgetEntry(
            date: Date(),
            title: "NEXUS MEDIA",
            artist: "Dark Romance Edition",
            album: "",
            isPlaying: false,
            isFavorite: false,
            progress: 0.42,
            accentHex: "#8B5CF6"
        )
    }

    func getSnapshot(in context: Context, completion: @escaping (NexusWidgetEntry) -> Void) {
        completion(loadEntry())
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<NexusWidgetEntry>) -> Void) {
        let entry = loadEntry()
        let next = Calendar.current.date(byAdding: .minute, value: 5, to: Date()) ?? Date().addingTimeInterval(300)
        completion(Timeline(entries: [entry], policy: .after(next)))
    }
}

struct NexusMediaWidgetEntryView: View {
    var entry: NexusWidgetProvider.Entry
    @Environment(\.widgetFamily) var family

    var body: some View {
        let accent = Color(nexusHex: entry.accentHex)

        if #available(iOS 16.0, *), family == .accessoryRectangular {
            VStack(alignment: .leading, spacing: 2) {
                HStack(spacing: 4) {
                    Image(systemName: entry.isPlaying ? "waveform" : "music.note")
                    Text("NEXUS MEDIA").font(.system(size: 9, weight: .bold))
                }
                Text(entry.title).font(.system(size: 12, weight: .bold)).lineLimit(1)
                Text(entry.artist).font(.system(size: 10)).lineLimit(1).opacity(0.8)
            }
        } else {
            ZStack {
                LinearGradient(
                    colors: [
                        Color(red: 0.03, green: 0.03, blue: 0.05),
                        accent.opacity(0.45),
                        Color(red: 0.06, green: 0.04, blue: 0.09)
                    ],
                    startPoint: .topLeading,
                    endPoint: .bottomTrailing
                )
                VStack(alignment: .leading, spacing: family == .systemLarge ? 12 : 6) {
                    HStack {
                        Image(systemName: entry.isPlaying ? "waveform" : "music.note")
                            .foregroundColor(accent)
                        Text("NEXUS MEDIA")
                            .font(.system(size: 10, weight: .bold))
                            .foregroundColor(.white.opacity(0.75))
                        Spacer()
                        if entry.isFavorite {
                            Image(systemName: "heart.fill")
                                .font(.system(size: 11))
                                .foregroundColor(Color(red: 1.0, green: 0.18, blue: 0.30))
                        }
                    }

                    if family == .systemLarge {
                        Spacer()
                        RoundedRectangle(cornerRadius: 14)
                            .fill(accent.opacity(0.28))
                            .frame(height: 140)
                            .overlay(
                                Image(systemName: entry.isPlaying ? "play.circle.fill" : "music.note")
                                    .font(.system(size: 46))
                                    .foregroundColor(.white.opacity(0.9))
                            )
                        Spacer()
                    }

                    Text(entry.title)
                        .font(.system(size: family == .systemSmall ? 13 : 16, weight: .bold))
                        .foregroundColor(.white)
                        .lineLimit(1)

                    Text(entry.album.isEmpty || family == .systemSmall ? entry.artist : "\(entry.artist) · \(entry.album)")
                        .font(.system(size: 11))
                        .foregroundColor(.white.opacity(0.75))
                        .lineLimit(1)

                    if family != .systemSmall {
                        ProgressView(value: entry.progress)
                            .tint(accent)
                        HStack(spacing: 22) {
                            Image(systemName: "backward.fill")
                                .font(.system(size: 13, weight: .semibold))
                                .foregroundColor(.white.opacity(0.86))
                            ZStack {
                                Circle()
                                    .fill(Color.white.opacity(0.9))
                                    .frame(width: 30, height: 30)
                                Image(systemName: entry.isPlaying ? "pause.fill" : "play.fill")
                                    .font(.system(size: 13, weight: .bold))
                                    .foregroundColor(Color(red: 0.05, green: 0.04, blue: 0.08))
                            }
                            Image(systemName: "forward.fill")
                                .font(.system(size: 13, weight: .semibold))
                                .foregroundColor(.white.opacity(0.86))
                        }
                        .frame(maxWidth: .infinity, alignment: .center)
                        .padding(.top, 2)
                    }
                }
                .padding(14)
            }
        }
    }
}

@main
struct NexusMediaWidget: Widget {
    let kind: String = "NexusMediaWidget"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: NexusWidgetProvider()) { entry in
            NexusMediaWidgetEntryView(entry: entry)
        }
        .configurationDisplayName("NEXUS MEDIA")
        .description("Mostra a faixa atual, álbum e progresso com cor dinâmica derivada da capa.")
        .supportedFamilies(supportedFamilies())
    }

    private func supportedFamilies() -> [WidgetFamily] {
        if #available(iOS 16.0, *) {
            return [.systemSmall, .systemMedium, .systemLarge, .accessoryRectangular]
        }
        return [.systemSmall, .systemMedium, .systemLarge]
    }
}
