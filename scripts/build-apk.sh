#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
export JAVA_HOME="${JAVA_HOME:-$HOME/Android/jdk-21}"
export ANDROID_HOME="${ANDROID_HOME:-$HOME/Android/Sdk}"
export ANDROID_SDK_ROOT="$ANDROID_HOME"
export PATH="$JAVA_HOME/bin:$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/platform-tools:$PATH"

cd "$PROJECT_DIR"
npx cap sync android
if [ ! -f "$PROJECT_DIR/android/app/src/main/assets/public/sync-defaults.local.js" ]; then
  echo "/* optional local sync defaults not configured */" > "$PROJECT_DIR/android/app/src/main/assets/public/sync-defaults.local.js"
fi

cd "$PROJECT_DIR/android"
chmod +x ./gradlew
./gradlew assembleDebug

mkdir -p "$PROJECT_DIR/dist"
cp "$PROJECT_DIR/android/app/build/outputs/apk/debug/app-debug.apk" "$PROJECT_DIR/dist/WordBox-android.apk"
echo "APK 生成成功: $PROJECT_DIR/dist/WordBox-android.apk"
