package com.jinwoo.planner;

import android.content.Context;
import android.content.SharedPreferences;
import java.time.*;
import java.util.*;
import org.json.*;

/** 일정 모델 + 저장소 (기존 앱과 같은 SharedPreferences 형식 유지) */
class Plan {
    static final String[] DAYS = {"월", "화", "수", "목", "금", "토", "일"};
    static final String[] CATS = {"국어", "영어", "수학", "통사", "통과", "기타", "휴식"};
    static final int[] FG = {0xFF3A63C8, 0xFFC0507A, 0xFF2F7D5B, 0xFF8A5BC4, 0xFF1E8A94, 0xFFB9772A, 0xFF6B7A74};
    static final int[] BG = {0xFFE3EBFB, 0xFFFBE4EC, 0xFFDDF1E7, 0xFFEEE5F8, 0xFFD9F0F2, 0xFFF8EBD6, 0xFFE9EEEC};
    static final int[] LEADS = {0, 5, 10, 15, 30};

    String id = UUID.randomUUID().toString();
    String title; int day, start, end, cat, lead; boolean alarm = true;

    Plan(String title, int day, int start, int end, int cat) {
        this.title = title; this.day = day; this.start = start; this.end = end; this.cat = cat;
    }

    static class Next { Plan p; ZonedDateTime at; Next(Plan p, ZonedDateTime at) { this.p = p; this.at = at; } }

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences("planner", 0); }

    static void add(List<Plan> l, String t, int d, int s, int e, int c) { l.add(new Plan(t, d, s, e, c)); }

    static List<Plan> defaults() {
        List<Plan> l = new ArrayList<Plan>();
        for (int d = 0; d < 7; d++) {
            add(l, "영단어", d, 510, 550, 1);
            add(l, (d == 2 || d == 5) ? "국어 숙제" : d == 6 ? "국어 복습" : "국어 인강", d, 560, 660, 0);
            add(l, d < 5 ? "영어 인강" : "영어 복습", d, 670, 730, 1);
            if (d == 0) add(l, "확통 현강", d, 810, 1020, 2);
            else if (d == 6) add(l, "국어 학원", d, 780, 1080, 0);
            else {
                add(l, d == 5 ? "대수 복습" : "대수 인강", d, 810, 900, 2);
                add(l, d == 5 ? "미적 복습" : (d == 2 || d == 4) ? "수학 숙제" : "미적 기출", d, 910, 1020, 2);
            }
            if (d == 5) add(l, "수학 현강", d, 1110, 1320, 2);
            else if (d == 6) { add(l, "주간 복습", d, 1110, 1190, 6); add(l, "자유시간", d, 1200, 1320, 6); }
            else {
                int odd = d % 2;
                add(l, odd != 0 ? "통과 인강" : "통사 인강", d, 1110, 1190, odd != 0 ? 4 : 3);
                add(l, d == 0 ? "확통 복습" : d == 2 ? "통과 인강" : d == 4 ? "수학 오답" : "운동", d, 1200, 1290,
                        (d == 0 || d == 4) ? 2 : d == 2 ? 4 : 5);
                if (odd == 0) add(l, "단어 복습", d, 1290, 1320, 1);
            }
        }
        return l;
    }

    static List<Plan> load(Context c) {
        String s = prefs(c).getString("plans", null);
        if (s == null) { List<Plan> d = defaults(); save(c, d); return d; }
        List<Plan> l = new ArrayList<Plan>();
        try {
            JSONArray a = new JSONArray(s);
            for (int i = 0; i < a.length(); i++) l.add(parse(a.getJSONObject(i)));
        } catch (JSONException e) { /* 손상된 데이터는 읽은 만큼만 */ }
        sort(l);
        return l;
    }

    static void sort(List<Plan> l) {
        Collections.sort(l, new Comparator<Plan>() {
            public int compare(Plan a, Plan b) { return (a.day * 1440 + a.start) - (b.day * 1440 + b.start); }
        });
    }

    static Plan parse(JSONObject o) throws JSONException {
        Plan p = new Plan(o.getString("title"), o.getInt("day"), o.getInt("start"), o.getInt("end"), o.getInt("cat"));
        p.id = o.getString("id"); p.lead = o.optInt("lead"); p.alarm = o.optBoolean("alarm", true);
        return p;
    }

    static void save(Context c, List<Plan> l) {
        JSONArray a = new JSONArray();
        try {
            for (Plan p : l) a.put(new JSONObject().put("id", p.id).put("title", p.title).put("day", p.day)
                    .put("start", p.start).put("end", p.end).put("cat", p.cat).put("lead", p.lead).put("alarm", p.alarm));
        } catch (JSONException e) { throw new IllegalStateException(e); }
        prefs(c).edit().putString("plans", a.toString()).apply();
    }

    // ---- 날짜별 메모 / 완료 체크 ----
    static String memoKey(Plan p, LocalDate d) { return "memo:" + d + ":" + p.id; }
    static String doneKey(Plan p, LocalDate d) { return "done:" + d + ":" + p.id; }
    static boolean isDone(Context c, Plan p, LocalDate d) { return prefs(c).getBoolean(doneKey(p, d), false); }
    static void setDone(Context c, Plan p, LocalDate d, boolean v) {
        if (v) prefs(c).edit().putBoolean(doneKey(p, d), true).apply();
        else prefs(c).edit().remove(doneKey(p, d)).apply();
    }

    static List<Plan> forDay(List<Plan> all, int day) {
        List<Plan> r = new ArrayList<Plan>();
        for (Plan p : all) if (p.day == day) r.add(p);
        return r;
    }

    static int doneCount(Context c, List<Plan> dayPlans, LocalDate d) {
        int n = 0;
        for (Plan p : dayPlans) if (isDone(c, p, d)) n++;
        return n;
    }

    /** 오늘(미완료면 어제)부터 거꾸로, 일정을 전부 끝낸 날이 연속된 일수 */
    static int streak(Context c, List<Plan> all) {
        LocalDate d = LocalDate.now();
        int n = 0;
        for (int i = 0; i < 90; i++) {
            List<Plan> ps = forDay(all, d.getDayOfWeek().getValue() - 1);
            boolean full = !ps.isEmpty() && doneCount(c, ps, d) == ps.size();
            if (full) n++;
            else if (!(i == 0 || ps.isEmpty())) break;  // 오늘 미완료·일정 없는 날은 건너뜀
            d = d.minusDays(1);
        }
        return n;
    }

    // ---- 시간 ----
    static int minute(LocalTime t) { return t.getHour() * 60 + t.getMinute(); }
    static ZonedDateTime at(LocalDate d, int min) { return d.atStartOfDay(ZoneId.systemDefault()).plusMinutes(min); }
    static LocalDate weekStart(LocalDate d) { return d.minusDays(d.getDayOfWeek().getValue() - 1); }

    static String time(int m) {
        if (m >= 1440) return "밤 12:00";
        int h = m / 60 % 12;
        return (m / 60 >= 12 ? "오후 " : "오전 ") + (h == 0 ? 12 : h) + String.format(Locale.KOREA, ":%02d", m % 60);
    }
    static String range(Plan p) { return time(p.start) + " – " + time(p.end); }

    static Plan current(List<Plan> l, ZonedDateTime now) {
        int m = minute(now.toLocalTime()), d = now.getDayOfWeek().getValue() - 1;
        for (Plan p : l) if (p.day == d && p.start <= m && m < p.end) return p;
        return null;
    }

    static Next next(List<Plan> l, ZonedDateTime now) {
        Next best = null;
        LocalDate ws = weekStart(now.toLocalDate());
        for (Plan p : l) {
            ZonedDateTime t = at(ws.plusDays(p.day), p.start);
            if (!t.isAfter(now)) t = t.plusWeeks(1);
            if (best == null || t.isBefore(best.at)) best = new Next(p, t);
        }
        return best;
    }
}
