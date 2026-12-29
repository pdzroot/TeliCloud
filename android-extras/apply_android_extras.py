import os
import shutil

java_dir = "android/app/src/main/java/com/telicloud/android"
os.makedirs(java_dir, exist_ok=True)
shutil.copy("android-extras/TeliCloudDocumentsProvider.java", f"{java_dir}/TeliCloudDocumentsProvider.java")
shutil.copy("android-extras/TeliCloudCloudMediaProvider.java", f"{java_dir}/TeliCloudCloudMediaProvider.java")

manifest_path = "android/app/src/main/AndroidManifest.xml"
with open(manifest_path, "r", encoding="utf-8") as f:
    xml = f.read()

permissions = """
    <uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.CAMERA" />
    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />
    <uses-permission android:name="android.permission.READ_MEDIA_IMAGES" />
    <uses-permission android:name="android.permission.READ_MEDIA_VIDEO" />
    <uses-permission android:name="android.permission.READ_MEDIA_AUDIO" />
    <uses-permission android:name="android.permission.READ_EXTERNAL_STORAGE" android:maxSdkVersion="32" />
    <uses-permission android:name="android.permission.WRITE_EXTERNAL_STORAGE" android:maxSdkVersion="29" />
"""

providers = """
        <provider
            android:name="com.telicloud.android.TeliCloudDocumentsProvider"
            android:authorities="com.telicloud.android.documents"
            android:exported="true"
            android:grantUriPermissions="true"
            android:permission="android.permission.MANAGE_DOCUMENTS">
            <intent-filter>
                <action android:name="android.content.action.DOCUMENTS_PROVIDER" />
            </intent-filter>
        </provider>

        <provider
            android:name="com.telicloud.android.TeliCloudCloudMediaProvider"
            android:authorities="com.telicloud.android.cloudmedia"
            android:exported="true"
            android:permission="com.android.providers.media.permission.MANAGE_CLOUD_MEDIA_PROVIDERS">
            <intent-filter>
                <action android:name="android.content.action.CLOUD_MEDIA_PROVIDER" />
            </intent-filter>
        </provider>
"""

if "READ_MEDIA_IMAGES" not in xml:
    xml = xml.replace("<application", permissions + "\n    <application", 1)

if "TeliCloudDocumentsProvider" not in xml:
    xml = xml.replace("</application>", providers + "\n    </application>", 1)

with open(manifest_path, "w", encoding="utf-8") as f:
    f.write(xml)

print("Applied Android permissions, DocumentsProvider, and CloudMediaProvider successfully!")
