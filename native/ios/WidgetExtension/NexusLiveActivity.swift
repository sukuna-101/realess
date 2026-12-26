#if canImport(ActivityKit)
import ActivityKit
import WidgetKit
import SwiftUI

/**
 * NEXUS MEDIA Master 2.0 — Live Activity & Dynamic Island Template (iOS 16.2+)
 * Attach to a Widget Extension target in Xcode with NSSupportsLiveActivities = YES.
 */
struct NexusPlaybackAttributes: ActivityAttributes {
    public struct ContentState: Codable, Hashable {
        var title: String
        var artist: String
        var isPlaying: Bool
        var progress: Double
    }
    var sessionName: String
}

@available(iOS 16.2, *)
struct NexusPlaybackLiveActivity: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: NexusPlaybackAttributes.self) { context in
            HStack(spacing: 12) {
                Image(systemName: context.state.isPlaying ? "waveform" : "pause.fill")
                    .foregroundColor(Color(red: 1.0, green: 0.18, blue: 0.30))
                VStack(alignment: .leading, spacing: 2) {
                    Text(context.state.title)
                        .font(.system(size: 14, weight: .bold))
                        .foregroundColor(.white)
                        .lineLimit(1)
                    Text(context.state.artist)
                        .font(.system(size: 11))
                        .foregroundColor(.white.opacity(0.75))
                        .lineLimit(1)
                }
                Spacer()
                ProgressView(value: context.state.progress)
                    .frame(width: 64)
                    .tint(Color(red: 1.0, green: 0.18, blue: 0.30))
            }
            .padding(14)
            .activityBackgroundTint(Color(red: 0.05, green: 0.04, blue: 0.08))
            .activitySystemActionForegroundColor(.white)
        } dynamicIsland: { context in
            DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    Image(systemName: "music.note")
                        .foregroundColor(Color(red: 1.0, green: 0.18, blue: 0.30))
                }
                DynamicIslandExpandedRegion(.center) {
                    VStack(spacing: 2) {
                        Text(context.state.title)
                            .font(.caption.bold())
                            .lineLimit(1)
                        Text(context.state.artist)
                            .font(.caption2)
                            .foregroundColor(.secondary)
                            .lineLimit(1)
                    }
                }
                DynamicIslandExpandedRegion(.bottom) {
                    ProgressView(value: context.state.progress)
                        .tint(Color(red: 1.0, green: 0.18, blue: 0.30))
                }
            } compactLeading: {
                Image(systemName: context.state.isPlaying ? "waveform" : "pause.fill")
                    .foregroundColor(Color(red: 1.0, green: 0.18, blue: 0.30))
            } compactTrailing: {
                Text(context.state.isPlaying ? "ON" : "II")
                    .font(.caption2.bold())
            } minimal: {
                Image(systemName: "music.note")
                    .foregroundColor(Color(red: 1.0, green: 0.18, blue: 0.30))
            }
        }
    }
}
#endif
