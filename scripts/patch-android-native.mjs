import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const androidRoot = path.resolve(rootDir, 'android');
if (!fs.existsSync(androidRoot)) {
  console.error('android/ folder not found. Run `npx cap add android` first.');
  process.exit(1);
}

// Read version from package.json so APK versionName/versionCode stay in sync
const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
const appVersion = String(pkg.version || '1.1.0').trim();
const [major = 1, minor = 0, patch = 0] = appVersion
  .split(/[.+-]/)
  .map((part) => Number.parseInt(part, 10) || 0);
const versionCode = Math.max(1, major * 10000 + minor * 100 + patch);

// 1. Copy Kotlin plugins, widgets, and XML resources
const copies = [
  ['native/android/src/main/java/app/nexusmedia/plugins', 'android/app/src/main/java/app/nexusmedia/plugins'],
  ['native/android/src/main/java/app/nexusmedia/widgets', 'android/app/src/main/java/app/nexusmedia/widgets'],
  ['native/android/src/main/res/layout', 'android/app/src/main/res/layout'],
  ['native/android/src/main/res/xml', 'android/app/src/main/res/xml'],
];

for (const [srcRel, dstRel] of copies) {
  const src = path.resolve(rootDir, srcRel);
  const dst = path.resolve(rootDir, dstRel);
  if (!fs.existsSync(src)) continue;
  fs.mkdirSync(dst, { recursive: true });
  for (const file of fs.readdirSync(src)) {
    fs.copyFileSync(path.join(src, file), path.join(dst, file));
  }
}

// 2. Replace default Capacitor launcher icons with NEXUS MEDIA icons & #050508 color resource
const resDir = path.join(androidRoot, 'app/src/main/res');
const valuesDir = path.join(resDir, 'values');
fs.mkdirSync(valuesDir, { recursive: true });

const icon512 = path.join(rootDir, 'public/pwa-512x512.png');
const iconMaskable = path.join(rootDir, 'public/pwa-maskable-512x512.png');
const icon192 = path.join(rootDir, 'public/pwa-192x192.png');
if (fs.existsSync(resDir) && fs.existsSync(icon512)) {
  const mipmapDirs = ['mipmap-mdpi', 'mipmap-hdpi', 'mipmap-xhdpi', 'mipmap-xxhdpi', 'mipmap-xxxhdpi'];
  for (const dir of mipmapDirs) {
    const targetDir = path.join(resDir, dir);
    if (!fs.existsSync(targetDir)) continue;
    for (const dup of ['ic_launcher.webp', 'ic_launcher_round.webp', 'ic_launcher_foreground.webp']) {
      const dupPath = path.join(targetDir, dup);
      if (fs.existsSync(dupPath)) fs.unlinkSync(dupPath);
    }
    const isSmall = dir === 'mipmap-mdpi' || dir === 'mipmap-hdpi';
    const baseIcon = isSmall && fs.existsSync(icon192) ? icon192 : icon512;
    fs.copyFileSync(baseIcon, path.join(targetDir, 'ic_launcher.png'));
    fs.copyFileSync(baseIcon, path.join(targetDir, 'ic_launcher_round.png'));
    fs.copyFileSync(
      fs.existsSync(iconMaskable) ? iconMaskable : baseIcon,
      path.join(targetDir, 'ic_launcher_foreground.png')
    );
  }
}

// Ensure proper AAPT2 color resource @color/nexus_bg (#050508) instead of inline hex in styles.xml
const colorsPath = path.join(valuesDir, 'colors.xml');
if (fs.existsSync(colorsPath)) {
  let colorsXml = fs.readFileSync(colorsPath, 'utf8');
  if (!colorsXml.includes('name="nexus_bg"')) {
    colorsXml = colorsXml.replace(
      '</resources>',
      '    <color name="nexus_bg">#050508</color>\n</resources>'
    );
    fs.writeFileSync(colorsPath, colorsXml, 'utf8');
  }
} else {
  fs.writeFileSync(
    colorsPath,
    '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="nexus_bg">#050508</color>\n</resources>\n',
    'utf8'
  );
}

const icBgPath = path.join(valuesDir, 'ic_launcher_background.xml');
if (fs.existsSync(icBgPath)) {
  let bgXml = fs.readFileSync(icBgPath, 'utf8');
  bgXml = bgXml.replace(
    /(<color name="ic_launcher_background">)[^<]+(<\/color>)/,
    '$1#050508$2'
  );
  fs.writeFileSync(icBgPath, bgXml, 'utf8');
}

const stylesPath = path.join(valuesDir, 'styles.xml');
if (fs.existsSync(stylesPath)) {
  let stylesXml = fs.readFileSync(stylesPath, 'utf8');
  if (!stylesXml.includes('android:windowBackground') && stylesXml.includes('AppTheme.NoActionBarLaunch')) {
    stylesXml = stylesXml.replace(
      /(<style name="AppTheme\.NoActionBarLaunch"[^>]*>)/,
      '$1\n        <item name="android:windowBackground">@color/nexus_bg</item>'
    );
  }
  stylesXml = stylesXml.replace(
    /(<item name="android:background">)[^<]+(<\/item>)/g,
    '$1@color/nexus_bg$2'
  );
  fs.writeFileSync(stylesPath, stylesXml, 'utf8');
}

const stringsPath = path.join(valuesDir, 'strings.xml');
if (fs.existsSync(stringsPath)) {
  let stringsXml = fs.readFileSync(stringsPath, 'utf8');
  stringsXml = stringsXml.replace(
    /(<string name="app_name">)[^<]+(<\/string>)/,
    '$1NEXUS MEDIA$2'
  );
  stringsXml = stringsXml.replace(
    /(<string name="title_activity_main">)[^<]+(<\/string>)/,
    '$1NEXUS MEDIA$2'
  );
  fs.writeFileSync(stringsPath, stringsXml, 'utf8');
}

// 3. Ensure variables.gradle keeps broad compatibility (Android 6.0+ / API 23 for older & newer Redmi models)
const variablesGradlePath = path.join(androidRoot, 'variables.gradle');
if (fs.existsSync(variablesGradlePath)) {
  let varsGradle = fs.readFileSync(variablesGradlePath, 'utf8');
  if (/minSdkVersion\s*=\s*\d+/.test(varsGradle)) {
    varsGradle = varsGradle.replace(/minSdkVersion\s*=\s*\d+/, 'minSdkVersion = 23');
    fs.writeFileSync(variablesGradlePath, varsGradle, 'utf8');
    console.log('Set Android minSdkVersion = 23 (Android 6.0+ compatibility for all Redmi models).');
  }
}

// 4. Ensure root android/build.gradle includes Kotlin Gradle Plugin classpath
const rootGradlePath = path.join(androidRoot, 'build.gradle');
if (fs.existsSync(rootGradlePath)) {
  let rootGradle = fs.readFileSync(rootGradlePath, 'utf8');
  if (!rootGradle.includes('kotlin-gradle-plugin')) {
    rootGradle = rootGradle.replace(
      /(dependencies\s*\{)/,
      `$1\n        classpath "org.jetbrains.kotlin:kotlin-gradle-plugin:2.0.21"`
    );
    fs.writeFileSync(rootGradlePath, rootGradle, 'utf8');
  }
}

// 5. Ensure android/app/build.gradle applies kotlin-android, matches jvmTarget, sets universal ABIs (32/64-bit), syncs version & adds androidx.documentfile
const appGradlePath = path.join(androidRoot, 'app/build.gradle');
if (fs.existsSync(appGradlePath)) {
  let appGradle = fs.readFileSync(appGradlePath, 'utf8');
  appGradle = appGradle.replace(/versionCode\s+\d+/, `versionCode ${versionCode}`);
  appGradle = appGradle.replace(/versionName\s+["'][^"']+["']/, `versionName "${appVersion}"`);

  // Universal ABI filters: covers 32-bit Redmi (9A/9C/10A/A1/A2/older) + 64-bit Redmi/Note/K/Turbo + emulators
  if (!appGradle.includes('abiFilters')) {
    appGradle = appGradle.replace(
      /(defaultConfig\s*\{)/,
      `$1\n        ndk {\n            abiFilters 'armeabi-v7a', 'arm64-v8a', 'x86', 'x86_64'\n        }`
    );
  }

  // Detect Java compileOptions version from Capacitor template (defaults to 21 on Cap 7)
  const javaVerMatch = appGradle.match(/JavaVersion\.VERSION_(\d+)/);
  const jvmTarget = javaVerMatch ? javaVerMatch[1] : '21';

  if (!appGradle.includes('kotlin-android') && !appGradle.includes('org.jetbrains.kotlin.android')) {
    if (/apply plugin:\s*['"]com\.android\.application['"]/.test(appGradle)) {
      appGradle = appGradle.replace(
        /(apply plugin:\s*['"]com\.android\.application['"])/,
        `$1\napply plugin: 'kotlin-android'`
      );
    } else if (/id\s*\(?\s*['"]com\.android\.application['"]\s*\)?/.test(appGradle)) {
      appGradle = appGradle.replace(
        /(id\s*\(?\s*['"]com\.android\.application['"]\s*\)?)/,
        `$1\n    id 'org.jetbrains.kotlin.android'`
      );
    }
  }

  if (!appGradle.includes('kotlinOptions')) {
    appGradle = appGradle.replace(
      /(android\s*\{)/,
      `$1\n    kotlinOptions {\n        jvmTarget = '${jvmTarget}'\n    }`
    );
  } else {
    appGradle = appGradle.replace(
      /jvmTarget\s*=\s*['"]\d+['"]/,
      `jvmTarget = '${jvmTarget}'`
    );
  }

  if (!appGradle.includes('androidx.documentfile:documentfile')) {
    appGradle = appGradle.replace(
      /(dependencies\s*\{)/,
      `$1\n    implementation "androidx.documentfile:documentfile:1.0.1"`
    );
  }
  fs.writeFileSync(appGradlePath, appGradle, 'utf8');
  console.log(`Configured Android Kotlin jvmTarget=${jvmTarget}, universal ABIs, versionName=${appVersion}, versionCode=${versionCode}.`);
}

// 6. Patch AndroidManifest.xml with broad Redmi/MIUI/HyperOS compatibility, permissions, services & widget
const manifestPath = path.join(androidRoot, 'app/src/main/AndroidManifest.xml');
if (fs.existsSync(manifestPath)) {
  let xml = fs.readFileSync(manifestPath, 'utf8');

  // Support all screen sizes/densities (Redmi A, C, Note, Turbo, K, Redmi Pad)
  if (!xml.includes('<supports-screens')) {
    xml = xml.replace(
      '</manifest>',
      `    <supports-screens
        android:smallScreens="true"
        android:normalScreens="true"
        android:largeScreens="true"
        android:xlargeScreens="true"
        android:anyDensity="true" />
</manifest>`
    );
  }

  // Safely add MIUI/HyperOS friendly <application> attributes without duplicating
  const appTagMatch = xml.match(/<application\b[^>]*>/);
  if (appTagMatch) {
    let appTag = appTagMatch[0];
    const desiredAttrs = [
      ['android:hardwareAccelerated', 'true'],
      ['android:largeHeap', 'true'],
      ['android:requestLegacyExternalStorage', 'true'],
    ];
    for (const [attr, val] of desiredAttrs) {
      if (!appTag.includes(attr)) {
        appTag = appTag.replace(/>$/, `\n        ${attr}="${val}">`);
      }
    }
    xml = xml.replace(appTagMatch[0], appTag);
  }

  const perms = [
    '<uses-permission android:name="android.permission.READ_MEDIA_AUDIO" />',
    '<uses-permission android:name="android.permission.READ_MEDIA_VIDEO" />',
    '<uses-permission android:name="android.permission.READ_MEDIA_IMAGES" />',
    '<uses-permission android:name="android.permission.POST_NOTIFICATIONS" />',
    '<uses-permission android:name="android.permission.READ_EXTERNAL_STORAGE" android:maxSdkVersion="32" />',
    '<uses-permission android:name="android.permission.FOREGROUND_SERVICE" />',
    '<uses-permission android:name="android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK" />',
    '<uses-permission android:name="android.permission.WAKE_LOCK" />',
    '<uses-permission android:name="android.permission.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS" />',
    '<uses-permission android:name="android.permission.SYSTEM_ALERT_WINDOW" />',
    '<uses-permission android:name="android.permission.WRITE_SETTINGS" />',
  ];
  const missingPerms = perms.filter((p) => {
    const match = p.match(/android:name="([^"]+)"/);
    return match && !xml.includes(match[1]);
  });
  if (missingPerms.length > 0) {
    xml = xml.replace('</manifest>', `    ${missingPerms.join('\n    ')}\n</manifest>`);
  }

  const components = `
        <service
            android:name="app.nexusmedia.plugins.NexusPlaybackForegroundService"
            android:enabled="true"
            android:exported="false"
            android:foregroundServiceType="mediaPlayback" />
        <service
            android:name="app.nexusmedia.plugins.NexusFloatingLyricsService"
            android:enabled="true"
            android:exported="false" />
        <receiver
            android:name="app.nexusmedia.widgets.NexusPlayerWidgetProvider"
            android:exported="true">
            <intent-filter>
                <action android:name="android.appwidget.action.APPWIDGET_UPDATE" />
            </intent-filter>
            <meta-data
                android:name="android.appwidget.provider"
                android:resource="@xml/nexus_player_widget_info" />
        </receiver>
`;
  if (!xml.includes('NexusPlaybackForegroundService')) {
    xml = xml.replace('</application>', `${components}    </application>`);
  }
  fs.writeFileSync(manifestPath, xml, 'utf8');
}

// 7. Register Capacitor plugins in MainActivity.java or MainActivity.kt
function findMainActivity(dir) {
  if (!fs.existsSync(dir)) return null;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const found = findMainActivity(full);
      if (found) return found;
    } else if (entry.name === 'MainActivity.java' || entry.name === 'MainActivity.kt') {
      return full;
    }
  }
  return null;
}

const mainActivity = findMainActivity(path.join(androidRoot, 'app/src/main/java'));
if (mainActivity) {
  let code = fs.readFileSync(mainActivity, 'utf8');
  if (!code.includes('NexusMediaStorePlugin')) {
    if (mainActivity.endsWith('.java')) {
      code = code.replace(
        /(package\s+[^;]+;)/,
        `$1\n\nimport android.os.Bundle;\nimport app.nexusmedia.plugins.NexusMediaStorePlugin;\nimport app.nexusmedia.plugins.NexusPlaybackPlugin;\nimport app.nexusmedia.plugins.NexusOverlayPlugin;`
      );
      code = code.replace(
        /public class MainActivity extends BridgeActivity\s*\{\s*\}/,
        `public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(NexusMediaStorePlugin.class);
        registerPlugin(NexusPlaybackPlugin.class);
        registerPlugin(NexusOverlayPlugin.class);
        super.onCreate(savedInstanceState);
    }
}`
      );
    } else {
      code = code.replace(
        /(package\s+[^\n]+)/,
        `$1\n\nimport android.os.Bundle\nimport app.nexusmedia.plugins.NexusMediaStorePlugin\nimport app.nexusmedia.plugins.NexusPlaybackPlugin\nimport app.nexusmedia.plugins.NexusOverlayPlugin`
      );
      code = code.replace(
        /class MainActivity\s*:\s*BridgeActivity\(\)\s*(\{\s*\})?/,
        `class MainActivity : BridgeActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        registerPlugin(NexusMediaStorePlugin::class.java)
        registerPlugin(NexusPlaybackPlugin::class.java)
        registerPlugin(NexusOverlayPlugin::class.java)
        super.onCreate(savedInstanceState)
    }
}`
      );
    }
    fs.writeFileSync(mainActivity, code, 'utf8');
  }
}

console.log(`NEXUS MEDIA universal Android patch applied successfully (v${appVersion}, versionCode ${versionCode}).`);
