package com.jinwoo.planner;

import android.Manifest;
import android.app.Activity;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;

/** 웹 버전과 똑같은 화면을 WebView로 띄우고, 일정·알림 설정만 네이티브(알람/위젯)와 동기화 */
public class MainActivity extends Activity {
    WebView web;
    ValueCallback<Uri[]> chooser;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        Window w = getWindow();
        w.setStatusBarColor(0xFFF4F7F5);
        w.setNavigationBarColor(0xFFFFFFFF);
        w.getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
        web = new WebView(this);
        web.setBackgroundColor(0xFFF4F7F5);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(true);
        s.setSupportZoom(false);
        s.setTextZoom(100);
        web.addJavascriptInterface(new Bridge(), "Android");
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (chooser != null) chooser.onReceiveValue(null);
                chooser = cb;
                Intent i = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
                try { startActivityForResult(i, 7); } catch (RuntimeException e) { chooser = null; return false; }
                return true;
            }
        });
        setContentView(web);
        web.loadUrl("file:///android_asset/index.html");
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED)
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 1);
        Reminder.refresh(this);
    }

    class Bridge {
        @JavascriptInterface public boolean pinWidget() {
            try {
                AppWidgetManager m = AppWidgetManager.getInstance(MainActivity.this);
                return m.isRequestPinAppWidgetSupported()
                    && m.requestPinAppWidget(new ComponentName(MainActivity.this, PlannerWidget.class), null, null);
            } catch (RuntimeException e) { return false; }
        }
        @JavascriptInterface public void sync(String plansJson, boolean notifications) {
            Plan.prefs(MainActivity.this).edit().putString("plans", plansJson).putBoolean("notifications", notifications).apply();
            Reminder.refresh(MainActivity.this);
        }
    }

    @Override protected void onActivityResult(int req, int res, Intent data) {
        if (req == 7 && chooser != null) {
            Uri[] r = res == RESULT_OK && data != null && data.getData() != null ? new Uri[]{data.getData()} : null;
            chooser.onReceiveValue(r);
            chooser = null;
        }
    }

    @Override public void onRequestPermissionsResult(int c, String[] p, int[] r) { Reminder.refresh(this); }

    @Override public void onBackPressed() {
        web.evaluateJavascript("(function(){var d=document.querySelector('#dim.on');if(d){d.click();return 1}var p=document.querySelector('#pop.on');if(p){p.querySelector('button').click();return 1}return 0})()",
            new ValueCallback<String>() {
                public void onReceiveValue(String v) { if (!"1".equals(v)) moveTaskToBack(true); }
            });
    }

    @Override protected void onResume() { super.onResume(); web.onResume(); }
    @Override protected void onPause() { super.onPause(); web.onPause(); }
}
