#!/usr/bin/env bash
set -euo pipefail

ANDROID_ROOT="$HOME/Android"
JDK_DIR="$ANDROID_ROOT/jdk-21"
SDK_DIR="$ANDROID_ROOT/Sdk"
mkdir -p "$ANDROID_ROOT" "$SDK_DIR/cmdline-tools"

if [ ! -x "$JDK_DIR/bin/java" ]; then
  echo ">>> 正在下载 Eclipse Temurin JDK 21 (Linux x64)..."
  JDK_TAR="$ANDROID_ROOT/temurin-jdk21.tar.gz"
  curl -fSL --retry 3 \
    "https://api.adoptium.net/v3/binary/latest/21/ga/linux/x64/jdk/hotspot/normal/eclipse?project=jdk" \
    -o "$JDK_TAR"
  rm -rf "$JDK_DIR"
  mkdir -p "$JDK_DIR"
  tar -xzf "$JDK_TAR" -C "$JDK_DIR" --strip-components=1
  rm -f "$JDK_TAR"
fi

echo ">>> Java 版本:"
"$JDK_DIR/bin/java" -version

if [ ! -x "$SDK_DIR/cmdline-tools/latest/bin/sdkmanager" ]; then
  echo ">>> 正在下载 Android SDK Command-Line Tools..."
  TOOLS_ZIP="$ANDROID_ROOT/cmdline-tools.zip"
  curl -fSL --retry 3 \
    "https://dl.google.com/android/repository/commandlinetools-linux-11076708_latest.zip" \
    -o "$TOOLS_ZIP"
  rm -rf "$SDK_DIR/cmdline-tools/latest" "$SDK_DIR/cmdline-tools/cmdline-tools"
  unzip -q "$TOOLS_ZIP" -d "$SDK_DIR/cmdline-tools"
  mv "$SDK_DIR/cmdline-tools/cmdline-tools" "$SDK_DIR/cmdline-tools/latest"
  rm -f "$TOOLS_ZIP"
fi

export JAVA_HOME="$JDK_DIR"
export ANDROID_HOME="$SDK_DIR"
export ANDROID_SDK_ROOT="$SDK_DIR"
export PATH="$JAVA_HOME/bin:$SDK_DIR/cmdline-tools/latest/bin:$SDK_DIR/platform-tools:$PATH"

echo ">>> 正在安装 Android SDK 35 与 Build Tools..."
yes | sdkmanager --sdk_root="$SDK_DIR" --licenses >/dev/null 2>&1 || true
sdkmanager --sdk_root="$SDK_DIR" "platform-tools" "platforms;android-35" "build-tools;35.0.0"

echo ">>> Android 编译环境安装完成!"
