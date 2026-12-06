#!/bin/bash
# 주간 플래너 APK 빌드 (aapt + javac + dalvik-exchange + apksigner)
set -e
cd "$(dirname "$0")"
AJ=/usr/lib/android-sdk/platforms/android-23/android.jar
FW=${FRAMEWORK_JAR:?FRAMEWORK_JAR=android-all jar 경로}
OUT=${OUT_DIR:-build}
rm -rf $OUT && mkdir -p $OUT/gen $OUT/classes
aapt package -f -m -J $OUT/gen -M AndroidManifest.xml -S res -A assets -I $AJ -F $OUT/base.apk
javac -nowarn -source 8 -target 8 -classpath "$FW" -d $OUT/classes $(find src $OUT/gen -name '*.java') 2>&1 | grep -v "^Note\|warning\|JAVA_TOOL\|_JAVA_OPT" || true
[ -s $OUT/classes/com/jinwoo/planner/MainActivity.class ] || { echo "컴파일 실패"; exit 1; }
dalvik-exchange --dex --min-sdk-version=26 --output=$OUT/classes.dex $OUT/classes
cp $OUT/base.apk $OUT/unsigned.apk && (cd $OUT && aapt add unsigned.apk classes.dex >/dev/null)
zipalign -f 4 $OUT/unsigned.apk $OUT/aligned.apk
KS=${KEYSTORE:-$OUT/../planner.keystore}
[ -f "$KS" ] || keytool -genkeypair -keystore "$KS" -alias planner -keyalg RSA -keysize 2048 -validity 10000 -storepass planner -keypass planner -dname "CN=Weekly Planner" >/dev/null 2>&1
apksigner sign --ks "$KS" --ks-pass pass:planner --key-pass pass:planner --out $OUT/WeeklyPlanner-3.apk $OUT/aligned.apk
echo "built: $OUT/WeeklyPlanner-3.apk"
