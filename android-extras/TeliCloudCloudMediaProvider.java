package com.telicloud.android;

import android.annotation.TargetApi;
import android.content.res.AssetFileDescriptor;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.graphics.Point;
import android.os.Build;
import android.os.Bundle;
import android.os.CancellationSignal;
import android.os.ParcelFileDescriptor;
import android.provider.CloudMediaProvider;
import android.provider.CloudMediaProviderContract;
import java.io.FileNotFoundException;

@TargetApi(Build.VERSION_CODES.TIRAMISU)
public class TeliCloudCloudMediaProvider extends CloudMediaProvider {
    private static final String COLLECTION_ID = "telicloud_saved_messages";

    @Override
    public boolean onCreate() {
        return true;
    }

    @Override
    public Bundle onGetMediaCollectionInfo(Bundle extras) {
        Bundle info = new Bundle();
        info.putString(CloudMediaProviderContract.MediaCollectionInfo.MEDIA_COLLECTION_ID, COLLECTION_ID);
        info.putLong(CloudMediaProviderContract.MediaCollectionInfo.LAST_MEDIA_SYNC_GENERATION, 1L);
        info.putString(CloudMediaProviderContract.MediaCollectionInfo.ACCOUNT_NAME, "TeliCloud");
        return info;
    }

    @Override
    public Cursor onQueryMedia(Bundle extras) {
        return new MatrixCursor(new String[]{
                CloudMediaProviderContract.MediaColumns.ID,
                CloudMediaProviderContract.MediaColumns.MIME_TYPE,
                CloudMediaProviderContract.MediaColumns.DATE_TAKEN_MILLIS,
                CloudMediaProviderContract.MediaColumns.SYNC_GENERATION,
                CloudMediaProviderContract.MediaColumns.SIZE_BYTES
        });
    }

    @Override
    public Cursor onQueryDeletedMedia(Bundle extras) {
        return new MatrixCursor(new String[]{CloudMediaProviderContract.MediaColumns.ID});
    }

    @Override
    public AssetFileDescriptor onOpenPreview(String mediaId, Point size, Bundle extras, CancellationSignal signal)
            throws FileNotFoundException {
        throw new FileNotFoundException("Open TeliCloud to preview cloud media.");
    }

    @Override
    public ParcelFileDescriptor onOpenMedia(String mediaId, Bundle extras, CancellationSignal signal)
            throws FileNotFoundException {
        throw new FileNotFoundException("Open TeliCloud to download cloud media.");
    }
}
