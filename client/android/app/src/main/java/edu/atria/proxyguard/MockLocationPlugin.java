package edu.atria.proxyguard;

import android.Manifest;
import android.content.Context;
import android.content.pm.PackageManager;
import android.location.Location;
import android.location.LocationManager;
import android.os.Build;
import android.provider.Settings;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.Arrays;
import java.util.List;

@CapacitorPlugin(name = "MockLocation")
public class MockLocationPlugin extends Plugin {

    private boolean isLocationMock(Location loc) {
        if (loc == null) return false;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            return loc.isMock();
        }
        return loc.isFromMockProvider();
    }

    @PluginMethod
    public void checkMockLocation(PluginCall call) {
        JSObject ret = new JSObject();
        boolean mockDetected = false;
        String detectedProvider = "";

        try {
            Context ctx = getContext();
            boolean hasFine = ContextCompat.checkSelfPermission(ctx, Manifest.permission.ACCESS_FINE_LOCATION)
                == PackageManager.PERMISSION_GRANTED;
            boolean hasCoarse = ContextCompat.checkSelfPermission(ctx, Manifest.permission.ACCESS_COARSE_LOCATION)
                == PackageManager.PERMISSION_GRANTED;

            if (hasFine || hasCoarse) {
                LocationManager lm = (LocationManager) ctx.getSystemService(Context.LOCATION_SERVICE);
                if (lm != null) {
                    List<String> providers = Build.VERSION.SDK_INT >= Build.VERSION_CODES.S
                        ? Arrays.asList(
                            LocationManager.GPS_PROVIDER,
                            LocationManager.FUSED_PROVIDER,
                            LocationManager.PASSIVE_PROVIDER,
                            LocationManager.NETWORK_PROVIDER
                        )
                        : Arrays.asList(
                            LocationManager.GPS_PROVIDER,
                            LocationManager.PASSIVE_PROVIDER,
                            LocationManager.NETWORK_PROVIDER
                        );

                    for (String p : providers) {
                        try {
                            Location loc = lm.getLastKnownLocation(p);
                            if (isLocationMock(loc)) {
                                mockDetected = true;
                                detectedProvider = p;
                                break;
                            }
                        } catch (SecurityException | IllegalArgumentException ignored) {
                        }
                    }
                }
            }

            if (!mockDetected && Build.VERSION.SDK_INT < Build.VERSION_CODES.M) {
                String legacyMock = Settings.Secure.getString(
                    ctx.getContentResolver(),
                    Settings.Secure.ALLOW_MOCK_LOCATION
                );
                if ("1".equals(legacyMock)) {
                    mockDetected = true;
                    detectedProvider = "legacy_setting";
                }
            }
        } catch (Exception ignored) {
        }

        ret.put("isMock", mockDetected);
        ret.put("provider", detectedProvider);
        call.resolve(ret);
    }
}
