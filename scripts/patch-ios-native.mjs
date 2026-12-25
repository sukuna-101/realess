import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const rootDir = process.cwd();
const iosAppDir = path.resolve(rootDir, 'ios/App/App');
if (!fs.existsSync(iosAppDir)) {
  console.error('ios/App/App folder not found. Run `npx cap add ios` first.');
  process.exit(1);
}

const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
const appVersion = String(pkg.version || '1.1.0').trim();
const [major = 1, minor = 0, patch = 0] = appVersion
  .split(/[.+-]/)
  .map((part) => Number.parseInt(part, 10) || 0);
const buildNumber = String(Math.max(1, major * 10000 + minor * 100 + patch));

// 1. Copy native Swift plugins into ios/App/App/Plugins
const srcPluginsDir = path.resolve(rootDir, 'native/ios/Plugin');
const dstPluginsDir = path.join(iosAppDir, 'Plugins');
const copiedSwiftFiles = [];
if (fs.existsSync(srcPluginsDir)) {
  fs.mkdirSync(dstPluginsDir, { recursive: true });
  for (const file of fs.readdirSync(srcPluginsDir)) {
    if (file.endsWith('.swift')) {
      const dst = path.join(dstPluginsDir, file);
      fs.copyFileSync(path.join(srcPluginsDir, file), dst);
      copiedSwiftFiles.push(file);
    }
  }
}

// 2. Copy NEXUS MEDIA icon into AppIcon.appiconset (upscale to 1024x1024 PNG on macOS via sips)
const appIconSetDir = path.join(iosAppDir, 'Assets.xcassets/AppIcon.appiconset');
const sourceIcon = path.join(rootDir, 'public/pwa-512x512.png');
if (fs.existsSync(appIconSetDir) && fs.existsSync(sourceIcon)) {
  const contentsJsonPath = path.join(appIconSetDir, 'Contents.json');
  const iconPngName = 'AppIcon-512@2x.png';
  const targetIcon = path.join(appIconSetDir, iconPngName);
  try {
    if (process.platform === 'darwin') {
      execFileSync('sips', ['-s', 'format', 'png', '-z', '1024', '1024', sourceIcon, '--out', targetIcon], {
        stdio: 'ignore',
      });
    } else {
      fs.copyFileSync(sourceIcon, targetIcon);
    }
  } catch {
    fs.copyFileSync(sourceIcon, targetIcon);
  }
  if (fs.existsSync(contentsJsonPath)) {
    const contents = JSON.parse(fs.readFileSync(contentsJsonPath, 'utf8'));
    if (Array.isArray(contents.images) && contents.images.length > 0) {
      let updated = false;
      for (const img of contents.images) {
        if (img.size === '1024x1024') {
          img.filename = iconPngName;
          updated = true;
        }
      }
      if (!updated) {
        contents.images[0].filename = iconPngName;
      }
      fs.writeFileSync(contentsJsonPath, JSON.stringify(contents, null, 2), 'utf8');
    }
  }
}

// 3. Patch Info.plist with version, display name, background audio, file sharing & usage strings
const infoPlistPath = path.join(iosAppDir, 'Info.plist');
if (fs.existsSync(infoPlistPath)) {
  let plist = fs.readFileSync(infoPlistPath, 'utf8');

  plist = plist.replace(
    /(<key>CFBundleShortVersionString<\/key>\s*<string>)[^<]+(<\/string>)/,
    `$1${appVersion}$2`
  );
  plist = plist.replace(
    /(<key>CFBundleVersion<\/key>\s*<string>)[^<]+(<\/string>)/,
    `$1${buildNumber}$2`
  );
  plist = plist.replace(
    /(<key>CFBundleDisplayName<\/key>\s*<string>)[^<]+(<\/string>)/,
    '$1NEXUS MEDIA$2'
  );

  const additions = [
    [
      'LSSupportsOpeningDocumentsInPlace',
      '    <key>LSSupportsOpeningDocumentsInPlace</key>\n    <true/>',
    ],
    [
      'UIFileSharingEnabled',
      '    <key>UIFileSharingEnabled</key>\n    <true/>',
    ],
    [
      'UIBackgroundModes',
      '    <key>UIBackgroundModes</key>\n    <array>\n        <string>audio</string>\n    </array>',
    ],
    [
      'NSAppleMusicUsageDescription',
      '    <key>NSAppleMusicUsageDescription</key>\n    <string>Permite importar músicas armazenadas localmente no dispositivo para reprodução offline.</string>',
    ],
    [
      'NSPhotoLibraryUsageDescription',
      '    <key>NSPhotoLibraryUsageDescription</key>\n    <string>Permite importar fotos e vídeos escolhidos por você para sua galeria local no NEXUS MEDIA.</string>',
    ],
    [
      'NSPhotoLibraryAddUsageDescription',
      '    <key>NSPhotoLibraryAddUsageDescription</key>\n    <string>Permite salvar imagens e vídeos exportados pelo NEXUS MEDIA na sua galeria.</string>',
    ],
    [
      'NSFaceIDUsageDescription',
      '    <key>NSFaceIDUsageDescription</key>\n    <string>Permite desbloquear a Pasta Privada do NEXUS MEDIA com segurança.</string>',
    ],
    [
      'ITSAppUsesNonExemptEncryption',
      '    <key>ITSAppUsesNonExemptEncryption</key>\n    <false/>',
    ],
  ];

  const missing = additions
    .filter(([key]) => !plist.includes(`<key>${key}</key>`))
    .map(([, snippet]) => snippet);

  if (missing.length > 0) {
    const closeIdx = plist.lastIndexOf('</dict>');
    if (closeIdx !== -1) {
      plist = `${plist.slice(0, closeIdx)}${missing.join('\n')}\n${plist.slice(closeIdx)}`;
    }
  }
  fs.writeFileSync(infoPlistPath, plist, 'utf8');
}

// 4. Register copied Swift plugins in Xcode project.pbxproj & sync MARKETING_VERSION when Ruby xcodeproj is available
const pbxprojPath = path.resolve(rootDir, 'ios/App/App.xcodeproj');
if (copiedSwiftFiles.length > 0 && fs.existsSync(pbxprojPath)) {
  try {
    const rubyScript = `
      require 'xcodeproj'
      project_path = ARGV[0]
      files = ARGV[1].split(',')
      app_version = ARGV[2]
      build_num = ARGV[3]
      project = Xcodeproj::Project.open(project_path)
      target = project.targets.find { |t| t.name == 'App' } || project.targets.first
      app_group = project.main_group.find_subpath('App', true)
      plugins_group = app_group.find_subpath('Plugins', true)
      plugins_group.set_source_tree('<group>')
      plugins_group.set_path('Plugins')
      files.each do |fname|
        existing = plugins_group.files.find { |f| f.path == fname || f.display_name == fname }
        file_ref = existing || plugins_group.new_file(fname)
        already_in_target = target.source_build_phase.files_references.any? { |r| r && (r.path == file_ref.path || r.display_name == fname) }
        target.source_build_phase.add_file_reference(file_ref) unless already_in_target
      end
      target.build_configurations.each do |config|
        config.build_settings['MARKETING_VERSION'] = app_version
        config.build_settings['CURRENT_PROJECT_VERSION'] = build_num
      end
      project.save
    `;
    execFileSync(
      'ruby',
      ['-e', rubyScript, pbxprojPath, copiedSwiftFiles.join(','), appVersion, buildNumber],
      { stdio: 'pipe' }
    );
    console.log('Registered Swift plugins and version inside App.xcodeproj.');
  } catch (err) {
    console.warn(
      'Note: Ruby xcodeproj gem not available here. If building locally on Mac, ensure ios/App/App/Plugins/*.swift are added to the App target in Xcode.',
      err instanceof Error ? err.message : ''
    );
  }
}

console.log(`NEXUS MEDIA native iOS patch applied successfully (v${appVersion}, build ${buildNumber}).`);
