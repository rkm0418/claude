package com.jinwoo.planner;

import android.appwidget.*;
import android.content.*;
import android.os.SystemClock;
import android.widget.RemoteViews;
import java.time.*;
import java.util.List;

public class PlannerWidget extends AppWidgetProvider {
    static void updateAll(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        int[] ids = m.getAppWidgetIds(new ComponentName(c, PlannerWidget.class));
        if (ids.length == 0) return;
        List<Plan> all = Plan.load(c);
        ZonedDateTime now = ZonedDateTime.now();
        Plan cur = Plan.current(all, now);
        Plan.Next nx = Plan.next(all, now);
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget);
        v.setTextViewText(R.id.w_title, cur != null ? cur.title : "휴식 시간");
        v.setTextViewText(R.id.w_time, cur != null ? Plan.range(cur) : "식사 · 이동 · 자유 시간");
        ZonedDateTime target = cur != null ? Plan.at(now.toLocalDate(), cur.end) : nx != null ? nx.at : null;
        v.setViewVisibility(R.id.w_chrono, target != null ? android.view.View.VISIBLE : android.view.View.GONE);
        if (target != null) {
            v.setChronometer(R.id.w_chrono, SystemClock.elapsedRealtime() + Math.max(0, Duration.between(now, target).toMillis()), "남은 %s", true);
            v.setChronometerCountDown(R.id.w_chrono, true);
        }
        v.setTextViewText(R.id.w_next, nx != null
                ? "다음 · " + nx.p.title + " / " + Plan.DAYS[nx.p.day] + " " + Plan.time(nx.p.start) : "다음 일정 없음");
        v.setOnClickPendingIntent(R.id.w_root, Reminder.open(c));
        m.updateAppWidget(ids, v);
    }

    @Override public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        updateAll(c);
        Reminder.schedule(c);
    }
}
