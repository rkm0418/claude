package com.jinwoo.planner;

import android.app.*;
import android.content.*;
import android.os.Build;
import java.time.*;
import java.util.List;

public class Reminder extends BroadcastReceiver {
    static final String TICK = "com.jinwoo.planner.TICK";

    static PendingIntent open(Context c) {
        return PendingIntent.getActivity(c, 0, new Intent(c, MainActivity.class), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    static PendingIntent tick(Context c) {
        return PendingIntent.getBroadcast(c, 1, new Intent(c, Reminder.class).setAction(TICK), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    static void refresh(Context c) { PlannerWidget.updateAll(c); schedule(c); }

    /** 다음 시작/종료/알림 시각 하나를 골라 알람 예약 */
    static void schedule(Context c) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        am.cancel(tick(c));
        ZonedDateTime now = ZonedDateTime.now();
        LocalDate ws = Plan.weekStart(now.toLocalDate());
        ZonedDateTime best = null;
        for (Plan p : Plan.load(c)) {
            for (int w = -1; w <= 1; w++) {
                LocalDate d = ws.plusWeeks(w).plusDays(p.day);
                ZonedDateTime[] ts = {Plan.at(d, p.start), Plan.at(d, p.end),
                        p.alarm ? Plan.at(d, p.start).minusMinutes(p.lead) : null};
                for (ZonedDateTime t : ts)
                    if (t != null && t.isAfter(now) && (best == null || t.isBefore(best))) best = t;
            }
        }
        if (best == null) return;
        long ms = best.toInstant().toEpochMilli();
        try {
            if (Build.VERSION.SDK_INT >= 31 && !am.canScheduleExactAlarms())
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, ms, tick(c));
            else am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, ms, tick(c));
        } catch (SecurityException e) {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, ms, tick(c));
        }
    }

    static void notify(Context c, Plan p) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        nm.createNotificationChannel(new NotificationChannel("schedule", "일정 알림", NotificationManager.IMPORTANCE_HIGH));
        Notification n = new Notification.Builder(c, "schedule").setSmallIcon(android.R.drawable.ic_popup_reminder)
                .setContentTitle(p.title + (p.lead > 0 ? " · " + p.lead + "분 전" : " 시작할 시간"))
                .setContentText(Plan.range(p)).setContentIntent(open(c)).setAutoCancel(true).build();
        try { nm.notify(p.id.hashCode(), n); } catch (SecurityException e) { /* 알림 권한 없음 */ }
    }

    @Override public void onReceive(Context c, Intent i) {
        if (TICK.equals(i.getAction()) && Plan.prefs(c).getBoolean("notifications", true)) {
            ZonedDateTime now = ZonedDateTime.now();
            LocalDate ws = Plan.weekStart(now.toLocalDate());
            List<Plan> all = Plan.load(c);
            for (Plan p : all) {
                if (!p.alarm) continue;
                for (int w = -1; w <= 1; w++) {
                    LocalDate d = ws.plusWeeks(w).plusDays(p.day);
                    long sec = Duration.between(Plan.at(d, p.start).minusMinutes(p.lead), now).getSeconds();
                    if (sec >= 0 && sec < 600) {
                        String key = "notified:" + d + ":" + p.id + ":" + p.start + ":" + p.lead;
                        if (!Plan.prefs(c).getBoolean(key, false)) {
                            notify(c, p);
                            Plan.prefs(c).edit().putBoolean(key, true).apply();
                        }
                    }
                }
            }
        }
        refresh(c);
    }
}
