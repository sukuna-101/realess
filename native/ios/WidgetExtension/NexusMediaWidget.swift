import WidgetKit
import SwiftUI

/**
 * NEXUS MEDIA Master 2.0 — WidgetKit Extension Template (iOS 16+)
 * Reads live track metadata from the shared App Group configured in Xcode:
 *   group.app.nexusmedia.local
 *
 * NOTE: Adding a Widget Extension target requires Apple Developer signing & App Groups
 * configured in Xcode (Signing & Capabilities). Unsigned CI IPAs only compile the main App target.
 */
struct NexusWidgetEntry: TimelineEntry {
    let date: Date
    let title: String
    let artist: String
    let album: String
    let isPlaying: Bool
    let progress: Double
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
            progress: progress
        )
    }

    func placeholder(in context: Context) -> NexusWidgetEntry {
        NexusWidgetEntry(date: Date(), title: "NEXUS MEDIA", artist: "Dark Romance Edition", album: "", isPlaying: false, progress: 0.4)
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
        ZStack {
            LinearGradient(
                colors: [Color(red: 0.03, green: 0.02, blue: 0.05), Color(red: 0.14, green: 0.06, blue: 0.18)],
                startPoint: .topLeading,
                endPoint: .bottomTrailing
            )
            VStack(alignment: .leading, spacing: 6) {
                HStack {
                    Image(systemName: entry.isPlaying ? "waveform" : "music.note")
                        .foregroundColor(Color(red: 1.0, green: 0.18, blue: 0.30))
                    Text("NEXUS MEDIA")
                        .font(.system(size: 10, weight: .bold))
                        .foregroundColor(.white.opacity(0.65))
                    Spacer()
                }
                Text(entry.title)
                    .font(.system(size: family == .systemSmall ? 13 : 15, weight: .bold))
                    .foregroundColor(.white)
                    .lineLimit(1)
                Text(entry.artist)
                    .font(.system(size: 11))
                    .foregroundColor(.white.opacity(0.72))
                    .lineLimit(1)
                if family != .systemSmall {
                    ProgressView(value: entry.progress)
                        .tint(Color(red: 1.0, green: 0.18, blue: 0.30))
                }
            }
            .padding(12)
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
        .description("Mostra a música atual e progresso diretamente na Tela de Início.")
        .supportedFamilies([.systemSmall, .systemMedium])
    }
}
