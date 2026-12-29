package io.github.zytocc.upnext

import android.content.Context
import android.content.pm.PackageManager
import android.os.Build

/** Android 17's local network protection. */
object LocalNetwork {
    /** `Manifest.permission.ACCESS_LOCAL_NETWORK`, written out so older
     *  versions' builds don't inline a constant they don't have. */
    const val PERMISSION = "android.permission.ACCESS_LOCAL_NETWORK"

    /** Whether this device holds the home network back from the app until the
     * person allows Nearby devices. */
    fun held(context: Context): Boolean =
        Build.VERSION.SDK_INT >= Build.VERSION_CODES.CINNAMON_BUN &&
            context.applicationInfo.targetSdkVersion >= Build.VERSION_CODES.CINNAMON_BUN &&
            context.checkSelfPermission(PERMISSION) != PackageManager.PERMISSION_GRANTED
}
