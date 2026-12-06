package com.jinwoo.planner;

import android.Manifest;
import android.animation.*;
import android.app.*;
import android.appwidget.AppWidgetManager;
import android.content.*;
import android.content.pm.PackageManager;
import android.graphics.Paint;
import android.graphics.Typeface;
import android.net.Uri;
import android.os.*;
import android.provider.Settings;
import android.text.InputType;
import android.view.*;
import android.view.animation.*;
import android.widget.*;
import java.time.*;
import java.util.*;

public class MainActivity extends Activity {
    // 화면 상태
    List<Plan> plans;
    LocalDate sel = LocalDate.now();
    int page = 0;
    final Handler handler = new Handler();
    String lastCur = "";

    // 뼈대
    FrameLayout overlay, pageHolder;
    View fab, navPill;
    TextView[] tabs = new TextView[3];

    // 오늘 화면
    Ui.Ring ring; TextView heroDate, heroTitle, heroSub, streakChip, monthTv;
    LinearLayout listBox, stripRow; View stripPill; FrameLayout stripWrap; View todayBtn;
    TextView[][] stripTxt = new TextView[7][3];
    // 시간표 화면
    View nowLine;

    final Runnable clock = new Runnable() {
        public void run() {
            tick();
            handler.postDelayed(this, 1000);
        }
    };

    // ───────────────────────── 생명주기 ─────────────────────────
    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        Window w = getWindow();
        w.setStatusBarColor(Ui.PAPER); w.setNavigationBarColor(0xFFFFFFFF);
        w.getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
        plans = Plan.load(this);

        overlay = new FrameLayout(this);
        overlay.setBackgroundColor(Ui.PAPER);
        LinearLayout col = new LinearLayout(this);
        col.setOrientation(LinearLayout.VERTICAL);
        overlay.addView(col, new FrameLayout.LayoutParams(-1, -1));

        FrameLayout content = new FrameLayout(this);
        col.addView(content, new LinearLayout.LayoutParams(-1, 0, 1f));
        pageHolder = new FrameLayout(this);
        content.addView(pageHolder, new FrameLayout.LayoutParams(-1, -1));

        TextView plus = tv("+", 30, 0xFFFFFFFF, false);
        plus.setGravity(Gravity.CENTER); plus.setIncludeFontPadding(false);
        plus.setBackground(Ui.rect(Ui.GREEN, dp(28)));
        plus.setElevation(dp(6));
        plus.setContentDescription("일정 추가");
        FrameLayout.LayoutParams fl = new FrameLayout.LayoutParams(dp(56), dp(56), Gravity.BOTTOM | Gravity.END);
        fl.setMargins(0, 0, dp(20), dp(20));
        content.addView(plus, fl);
        fab = plus;
        Ui.press(fab);
        fab.setOnClickListener(new View.OnClickListener() {
            public void onClick(View v) {
                v.animate().rotationBy(90).setDuration(300).setInterpolator(new OvershootInterpolator()).start();
                openEdit(null, dayIndex(), nextFreeStart());
            }
        });

        col.addView(buildNav(), new LinearLayout.LayoutParams(-1, dp(64)));
        setContentView(overlay);
        showPage(0, 0);
        askPermissionsOnce();
    }

    @Override protected void onResume() {
        super.onResume();
        plans = Plan.load(this);
        Reminder.refresh(this);
        showPage(page, 0);
        handler.post(clock);
    }

    @Override protected void onPause() { super.onPause(); handler.removeCallbacks(clock); }

    // ───────────────────────── 도우미 ─────────────────────────
    int dp(float v) { return Ui.dp(this, v); }
    int dayIndex() { return sel.getDayOfWeek().getValue() - 1; }
    boolean isToday() { return sel.equals(LocalDate.now()); }

    TextView tv(String s, float sp, int color, boolean bold) {
        TextView t = new TextView(this);
        t.setText(s); t.setTextSize(sp); t.setTextColor(color);
        if (bold) t.setTypeface(Typeface.DEFAULT_BOLD);
        return t;
    }

    LinearLayout.LayoutParams lp(int w, int h) { return new LinearLayout.LayoutParams(w, h); }
    LinearLayout.LayoutParams lp(int w, int h, float wt) { return new LinearLayout.LayoutParams(w, h, wt); }
    LinearLayout.LayoutParams lpm(int w, int h, int l, int t, int r, int b) {
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(w, h);
        p.setMargins(dp(l), dp(t), dp(r), dp(b));
        return p;
    }

    LinearLayout vbox() { LinearLayout l = new LinearLayout(this); l.setOrientation(LinearLayout.VERTICAL); return l; }
    LinearLayout hbox() { LinearLayout l = new LinearLayout(this); l.setGravity(Gravity.CENTER_VERTICAL); return l; }

    void toast(String s) { Toast.makeText(this, s, Toast.LENGTH_SHORT).show(); }

    String dateLabel(LocalDate d) { return d.getMonthValue() + "월 " + d.getDayOfMonth() + "일 " + Plan.DAYS[d.getDayOfWeek().getValue() - 1] + "요일"; }

    int nextFreeStart() {
        int s = 480;
        for (Plan p : Plan.forDay(plans, dayIndex())) s = Math.max(s, p.end);
        if (isToday() && page == 0) s = Math.max(s, (Plan.minute(LocalTime.now()) + 14) / 15 * 15);
        return Math.min(s, 1380);
    }

    // ───────────────────────── 하단 탭 ─────────────────────────
    View buildNav() {
        final FrameLayout nav = new FrameLayout(this);
        nav.setBackgroundColor(0xFFFFFFFF);
        nav.setElevation(dp(8));
        navPill = new View(this);
        navPill.setBackground(Ui.rect(0xFFE3F1EB, dp(18)));
        nav.addView(navPill, new FrameLayout.LayoutParams(0, dp(38), Gravity.CENTER_VERTICAL));
        LinearLayout row = new LinearLayout(this);
        String[] names = {"오늘", "시간표", "설정"};
        for (int i = 0; i < 3; i++) {
            final int idx = i;
            TextView t = tv(names[i], 14, Ui.MUTED, true);
            t.setGravity(Gravity.CENTER);
            Ui.press(t);
            t.setOnClickListener(new View.OnClickListener() {
                public void onClick(View v) { if (page != idx) showPage(idx, idx > page ? 1 : -1); }
            });
            tabs[i] = t;
            row.addView(t, lp(0, -1, 1f));
        }
        nav.addView(row, new FrameLayout.LayoutParams(-1, -1));
        nav.addOnLayoutChangeListener(new View.OnLayoutChangeListener() {
            public void onLayoutChange(View v, int l, int t, int r, int b, int ol, int ot, int or, int ob) {
                int tw = (r - l) / 3;
                FrameLayout.LayoutParams p = (FrameLayout.LayoutParams) navPill.getLayoutParams();
                int w = tw - dp(36);
                if (p.width != w) { p.width = w; navPill.setLayoutParams(p); }
                navPill.setTranslationX(page * tw + dp(18));
            }
        });
        return nav;
    }

    void moveNavPill() {
        int tw = overlay.getWidth() / 3;
        navPill.animate().translationX(page * tw + dp(18)).setDuration(380).setInterpolator(new OvershootInterpolator(1.1f)).start();
        for (int i = 0; i < 3; i++) tabs[i].setTextColor(i == page ? Ui.GREEN : Ui.MUTED);
    }

    // ───────────────────────── 페이지 전환 ─────────────────────────
    void showPage(final int p, int dir) {
        page = p;
        moveNavPill();
        while (pageHolder.getChildCount() > 1) pageHolder.removeViewAt(0);
        final View old = pageHolder.getChildCount() > 0 ? pageHolder.getChildAt(0) : null;
        View v = p == 0 ? buildToday() : p == 1 ? buildGrid() : buildSettings();
        pageHolder.addView(v, new FrameLayout.LayoutParams(-1, -1));
        if (old != null) {
            old.animate().alpha(0f).translationX(-dir * dp(36)).setDuration(160)
                    .withEndAction(new Runnable() { public void run() { pageHolder.removeView(old); } }).start();
        }
        if (dir != 0) {
            v.setAlpha(0f); v.setTranslationX(dir * dp(36));
            v.animate().alpha(1f).translationX(0).setDuration(320).setInterpolator(new DecelerateInterpolator(1.8f)).start();
        } else if (old != null) { pageHolder.removeView(old); }
        boolean showFab = p != 2;
        fab.animate().scaleX(showFab ? 1f : 0f).scaleY(showFab ? 1f : 0f).setDuration(260)
                .setInterpolator(showFab ? new OvershootInterpolator(2f) : new AccelerateInterpolator()).start();
        fab.setClickable(showFab);
    }

    void refreshPage() { showPage(page, 0); }

    // ───────────────────────── 오늘 화면 ─────────────────────────
    class SwipeScroll extends ScrollView {
        float dx, dy; boolean fired;
        SwipeScroll(Context c) { super(c); }
        @Override public boolean onInterceptTouchEvent(MotionEvent e) {
            switch (e.getActionMasked()) {
                case MotionEvent.ACTION_DOWN: dx = e.getX(); dy = e.getY(); fired = false; break;
                case MotionEvent.ACTION_MOVE:
                    float mx = e.getX() - dx, my = e.getY() - dy;
                    if (!fired && Math.abs(mx) > dp(70) && Math.abs(mx) > Math.abs(my) * 1.6f) {
                        fired = true;
                        changeDay(mx < 0 ? 1 : -1);
                        return true;
                    }
                    break;
            }
            return super.onInterceptTouchEvent(e);
        }
    }

    View buildToday() {
        ScrollView sv = new SwipeScroll(this);
        sv.setVerticalScrollBarEnabled(false);
        sv.setClipToPadding(false);
        sv.setPadding(0, 0, 0, dp(96));
        LinearLayout root = vbox();
        root.setPadding(dp(20), dp(14), dp(20), 0);
        sv.addView(root, new ViewGroup.LayoutParams(-1, -2));

        // 상단 줄
        LinearLayout top = hbox();
        TextView brand = tv("주간 플래너", 13, Ui.GREEN, true);
        top.addView(brand, lp(0, -2, 1f));
        TextView today = tv("오늘로", 12, Ui.GREEN, true);
        today.setPadding(dp(12), dp(6), dp(12), dp(6));
        today.setBackground(Ui.rect(0xFFE3F1EB, dp(16)));
        Ui.press(today);
        today.setOnClickListener(new View.OnClickListener() {
            public void onClick(View v) { goToDate(LocalDate.now()); }
        });
        todayBtn = today;
        top.addView(today);
        root.addView(top, lpm(-1, dp(32), 0, 0, 0, 10));

        // 히어로 카드
        LinearLayout hero = hbox();
        hero.setPadding(dp(20), dp(18), dp(16), dp(18));
        hero.setBackground(new android.graphics.drawable.GradientDrawable(
                android.graphics.drawable.GradientDrawable.Orientation.TL_BR, new int[]{Ui.GREEN, Ui.DEEP}));
        ((android.graphics.drawable.GradientDrawable) hero.getBackground()).setCornerRadius(dp(26));
        hero.setElevation(dp(4));
        LinearLayout hl = vbox();
        heroDate = tv("", 13, 0xB3FFFFFF, false);
        heroTitle = tv("", 23, 0xFFFFFFFF, true);
        heroTitle.setSingleLine(true); heroTitle.setEllipsize(android.text.TextUtils.TruncateAt.END);
        heroSub = tv("", 13, 0xCCFFFFFF, false);
        streakChip = tv("", 12, 0xFFFFE2A8, true);
        streakChip.setPadding(dp(10), dp(4), dp(10), dp(4));
        streakChip.setBackground(Ui.rect(0x26FFFFFF, dp(12)));
        hl.addView(heroDate);
        hl.addView(heroTitle, lpm(-1, -2, 0, 4, 0, 2));
        hl.addView(heroSub);
        hl.addView(streakChip, lpm(-2, -2, 0, 10, 0, 0));
        hero.addView(hl, lp(0, -2, 1f));
        ring = new Ui.Ring(this);
        hero.addView(ring, lpm(dp(86), dp(86), 8, 0, 0, 0));
        root.addView(hero, lp(-1, -2));
        Ui.rise(hero, 0, 18);

        // 주 이동 + 요일 스트립
        LinearLayout wk = hbox();
        TextView prev = tv("‹", 26, Ui.INK, false); prev.setGravity(Gravity.CENTER);
        TextView next = tv("›", 26, Ui.INK, false); next.setGravity(Gravity.CENTER);
        monthTv = tv("", 15, Ui.INK, true); monthTv.setGravity(Gravity.CENTER);
        prev.setContentDescription("이전 주"); next.setContentDescription("다음 주");
        Ui.press(prev); Ui.press(next);
        prev.setOnClickListener(new View.OnClickListener() { public void onClick(View v) { goToDate(sel.minusWeeks(1)); } });
        next.setOnClickListener(new View.OnClickListener() { public void onClick(View v) { goToDate(sel.plusWeeks(1)); } });
        wk.addView(prev, lp(dp(40), dp(40)));
        wk.addView(monthTv, lp(0, -2, 1f));
        wk.addView(next, lp(dp(40), dp(40)));
        root.addView(wk, lpm(-1, dp(44), 0, 14, 0, 4));

        stripWrap = new FrameLayout(this);
        stripPill = new View(this);
        stripPill.setBackground(Ui.rect(Ui.GREEN, dp(18)));
        stripWrap.addView(stripPill, new FrameLayout.LayoutParams(0, dp(74)));
        stripRow = new LinearLayout(this);
        for (int i = 0; i < 7; i++) {
            final int idx = i;
            LinearLayout cell = vbox(); cell.setGravity(Gravity.CENTER);
            TextView n = tv(Plan.DAYS[i], 12, Ui.MUTED, true);
            TextView d = tv("", 18, Ui.INK, true);
            TextView dot = tv("●", 7, 0x00000000, false);
            cell.addView(n); cell.addView(d, lpm(-2, -2, 0, 2, 0, 0)); cell.addView(dot);
            stripTxt[i][0] = n; stripTxt[i][1] = d; stripTxt[i][2] = dot;
            Ui.press(cell);
            cell.setOnClickListener(new View.OnClickListener() {
                public void onClick(View v) {
                    LocalDate t = Plan.weekStart(sel).plusDays(idx);
                    if (!t.equals(sel)) goToDate(t);
                }
            });
            stripRow.addView(cell, lp(0, dp(74), 1f));
        }
        stripWrap.addView(stripRow, new FrameLayout.LayoutParams(-1, dp(74)));
        stripWrap.addOnLayoutChangeListener(new View.OnLayoutChangeListener() {
            public void onLayoutChange(View v, int l, int t, int r, int b, int ol, int ot, int or, int ob) {
                int cw = (r - l) / 7;
                FrameLayout.LayoutParams p = (FrameLayout.LayoutParams) stripPill.getLayoutParams();
                if (p.width != cw - dp(6)) { p.width = cw - dp(6); stripPill.setLayoutParams(p); }
                stripPill.setTranslationX(dayIndex() * cw + dp(3));
            }
        });
        root.addView(stripWrap, lp(-1, dp(74)));

        listBox = vbox();
        root.addView(listBox, lpm(-1, -2, 0, 14, 0, 0));
        fillStrip();
        updateHero(false);
        renderList(0);
        return sv;
    }

    void fillStrip() {
        LocalDate ws = Plan.weekStart(sel);
        monthTv.setText(sel.getYear() + "년 " + sel.getMonthValue() + "월");
        for (int i = 0; i < 7; i++) {
            LocalDate d = ws.plusDays(i);
            List<Plan> ps = Plan.forDay(plans, i);
            boolean on = i == dayIndex();
            stripTxt[i][0].setTextColor(on ? 0xB3FFFFFF : Ui.MUTED);
            stripTxt[i][1].setText(String.valueOf(d.getDayOfMonth()));
            stripTxt[i][1].setTextColor(on ? 0xFFFFFFFF : d.equals(LocalDate.now()) ? Ui.CORAL : Ui.INK);
            boolean full = !ps.isEmpty() && Plan.doneCount(this, ps, d) == ps.size();
            stripTxt[i][2].setTextColor(full ? (on ? 0xFFFFE2A8 : Ui.AMBER) : on && !ps.isEmpty() ? 0x55FFFFFF : 0x00000000);
        }
        int cw = stripWrap.getWidth() / 7;
        if (cw > 0) stripPill.animate().translationX(dayIndex() * cw + dp(3)).setDuration(420)
                .setInterpolator(new OvershootInterpolator(1.3f)).start();
        boolean showBtn = !isToday();
        todayBtn.animate().alpha(showBtn ? 1f : 0f).scaleX(showBtn ? 1f : 0.7f).scaleY(showBtn ? 1f : 0.7f).setDuration(220).start();
        todayBtn.setClickable(showBtn);
    }

    void goToDate(LocalDate d) {
        int dir = d.isAfter(sel) ? 1 : -1;
        sel = d;
        fillStrip(); updateHero(true); renderList(dir);
    }

    void changeDay(int dir) {
        if (page != 0) return;
        goToDate(sel.plusDays(dir));
    }

    Plan activePlan() {
        return isToday() ? Plan.current(plans, ZonedDateTime.now()) : null;
    }

    void updateHero(boolean animate) {
        List<Plan> ps = Plan.forDay(plans, dayIndex());
        int done = Plan.doneCount(this, ps, sel);
        heroDate.setText(dateLabel(sel) + (isToday() ? " · 오늘" : ""));
        ring.set(ps.isEmpty() ? 0f : (float) done / ps.size(), done + "/" + ps.size(), animate);
        int st = Plan.streak(this, plans);
        streakChip.setVisibility(st > 0 ? View.VISIBLE : View.GONE);
        streakChip.setText("연속 " + st + "일 달성");
        updateHeroLive();
    }

    void updateHeroLive() {
        List<Plan> ps = Plan.forDay(plans, dayIndex());
        int done = Plan.doneCount(this, ps, sel);
        Plan cur = activePlan();
        if (cur != null) {
            ZonedDateTime now = ZonedDateTime.now();
            long mins = (Duration.between(now, Plan.at(sel, cur.end)).getSeconds() + 59) / 60;
            heroTitle.setText(cur.title);
            heroSub.setText(Plan.range(cur) + "  ·  남은 " + (mins >= 60 ? mins / 60 + "시간 " + mins % 60 + "분" : mins + "분"));
        } else if (isToday()) {
            Plan.Next nx = Plan.next(plans, ZonedDateTime.now());
            heroTitle.setText("쉬는 시간");
            heroSub.setText(nx == null ? "다음 일정 없음" : "다음 · " + nx.p.title + "  " + Plan.time(nx.p.start));
        } else {
            heroTitle.setText(ps.isEmpty() ? "일정 없는 날" : ps.size() + "개의 일정");
            heroSub.setText(ps.isEmpty() ? "여유로운 하루예요" : done == ps.size() ? "모두 끝냈어요!" : (ps.size() - done) + "개 남았어요");
        }
    }

    void renderList(int dir) {
        listBox.removeAllViews();
        List<Plan> ps = Plan.forDay(plans, dayIndex());
        if (ps.isEmpty()) {
            LinearLayout e = vbox(); e.setGravity(Gravity.CENTER);
            e.setPadding(dp(20), dp(36), dp(20), dp(36));
            e.setBackground(Ui.rect(0xFFFFFFFF, dp(22)));
            e.addView(tv("이 날은 일정이 없어요", 16, Ui.INK, true));
            TextView add = tv("+ 일정 추가", 14, 0xFFFFFFFF, true);
            add.setPadding(dp(18), dp(10), dp(18), dp(10));
            add.setBackground(Ui.rect(Ui.GREEN, dp(20)));
            Ui.press(add);
            add.setOnClickListener(new View.OnClickListener() { public void onClick(View v) { openEdit(null, dayIndex(), nextFreeStart()); } });
            e.addView(add, lpm(-2, -2, 0, 14, 0, 0));
            listBox.addView(e, lp(-1, -2));
            Ui.rise(e, 0, 20);
            return;
        }
        lastCur = String.valueOf(activePlan() == null ? "" : activePlan().id);
        for (int i = 0; i < ps.size(); i++) {
            View c = buildCard(ps.get(i));
            listBox.addView(c, lpm(-1, -2, 0, 0, 0, 10));
            if (dir == 0 && i >= 0 && listBox.getTag() == null) { Ui.rise(c, i, 22); }
            else {
                c.setAlpha(0f); c.setTranslationX(dir * dp(48));
                c.animate().alpha(1f).translationX(0).setStartDelay(Math.min(i, 10) * 40L).setDuration(380)
                        .setInterpolator(new DecelerateInterpolator(1.8f)).start();
            }
        }
        listBox.setTag("shown");
    }

    View buildCard(final Plan p) {
        final LinearLayout card = hbox();
        card.setPadding(dp(14), dp(14), dp(10), dp(14));
        card.setBackground(Ui.rect(0xFFFFFFFF, dp(20)));
        card.setElevation(dp(2));
        boolean done = Plan.isDone(this, p, sel);
        boolean active = activePlan() == p;

        View bar = new View(this);
        bar.setBackground(Ui.rect(Plan.FG[p.cat], dp(3)));
        card.addView(bar, lpm(dp(5), dp(46), 0, 0, 12, 0));

        LinearLayout mid = vbox();
        LinearLayout meta = hbox();
        boolean late = isToday() && !done && Plan.minute(LocalTime.now()) >= p.end;
        TextView time = tv(Plan.range(p), 12, late ? Ui.CORAL : Ui.MUTED, false);
        meta.addView(time);
        TextView catTv = tv(Plan.CATS[p.cat], 11, Plan.FG[p.cat], true);
        catTv.setPadding(dp(7), dp(1), dp(7), dp(1));
        catTv.setBackground(Ui.rect(Plan.BG[p.cat], dp(8)));
        meta.addView(catTv, lpm(-2, -2, 8, 0, 0, 0));
        if (active) {
            TextView live = tv("진행 중", 11, 0xFFFFFFFF, true);
            live.setPadding(dp(7), dp(1), dp(7), dp(1));
            live.setBackground(Ui.rect(Ui.CORAL, dp(8)));
            meta.addView(live, lpm(-2, -2, 6, 0, 0, 0));
            final ObjectAnimator pulse = ObjectAnimator.ofFloat(live, "alpha", 1f, 0.35f);
            pulse.setDuration(900); pulse.setRepeatMode(ValueAnimator.REVERSE); pulse.setRepeatCount(ValueAnimator.INFINITE);
            pulse.start();
            live.addOnAttachStateChangeListener(new View.OnAttachStateChangeListener() {
                public void onViewAttachedToWindow(View v) {}
                public void onViewDetachedFromWindow(View v) { pulse.cancel(); }
            });
        }
        mid.addView(meta);
        TextView title = tv(p.title, 17, Ui.INK, true);
        title.setSingleLine(true); title.setEllipsize(android.text.TextUtils.TruncateAt.END);
        if (done) title.setPaintFlags(title.getPaintFlags() | Paint.STRIKE_THRU_TEXT_FLAG);
        mid.addView(title, lpm(-1, -2, 0, 3, 0, 0));
        String memo = Plan.prefs(this).getString(Plan.memoKey(p, sel), "");
        TextView mt = tv(memo.isEmpty() ? "탭해서 공부 기록 남기기" : memo, 12, memo.isEmpty() ? 0xFFB3BDB8 : Ui.MUTED, false);
        mt.setSingleLine(true); mt.setEllipsize(android.text.TextUtils.TruncateAt.END);
        mid.addView(mt, lpm(-1, -2, 0, 3, 0, 0));
        mid.setAlpha(done ? 0.5f : 1f);
        card.addView(mid, lp(0, -2, 1f));

        TextView edit = tv("수정", 12, Ui.MUTED, true);
        edit.setPadding(dp(10), dp(12), dp(8), dp(12));
        Ui.press(edit);
        edit.setOnClickListener(new View.OnClickListener() { public void onClick(View v) { openEdit(p, p.day, p.start); } });
        card.addView(edit);

        final Ui.Check ck = new Ui.Check(this);
        ck.set(done, Plan.FG[p.cat], false);
        ck.setPadding(dp(4), dp(4), dp(4), dp(4));
        ck.setContentDescription("완료 체크");
        card.addView(ck, lp(dp(42), dp(42)));
        ck.setOnClickListener(new View.OnClickListener() {
            public void onClick(View v) { toggleDone(p, card); }
        });
        card.setTag(ck);

        Ui.press(card);
        card.setOnClickListener(new View.OnClickListener() { public void onClick(View v) { openMemo(p, sel); } });
        card.setOnLongClickListener(new View.OnLongClickListener() {
            public boolean onLongClick(View v) { openEdit(p, p.day, p.start); return true; }
        });
        return card;
    }

    void toggleDone(Plan p, LinearLayout card) {
        boolean now = !Plan.isDone(this, p, sel);
        List<Plan> ps = Plan.forDay(plans, dayIndex());
        boolean wasFull = Plan.doneCount(this, ps, sel) == ps.size();
        Plan.setDone(this, p, sel, now);
        Ui.Check ck = (Ui.Check) card.getTag();
        ck.set(now, Plan.FG[p.cat], true);
        View mid = card.getChildAt(1);
        TextView title = (TextView) ((LinearLayout) mid).getChildAt(1);
        title.setPaintFlags(now ? title.getPaintFlags() | Paint.STRIKE_THRU_TEXT_FLAG : title.getPaintFlags() & ~Paint.STRIKE_THRU_TEXT_FLAG);
        mid.animate().alpha(now ? 0.5f : 1f).setDuration(300).start();
        card.setScaleX(1f); card.setScaleY(1f);
        if (now) {
            ObjectAnimator.ofPropertyValuesHolder(card, PropertyValuesHolder.ofFloat("scaleX", 1f, 1.025f, 1f),
                    PropertyValuesHolder.ofFloat("scaleY", 1f, 1.025f, 1f)).setDuration(340).start();
            card.performHapticFeedback(HapticFeedbackConstants.VIRTUAL_KEY);
        }
        updateHero(true);
        fillStrip();
        if (now && !wasFull && Plan.doneCount(this, ps, sel) == ps.size()) celebrate();
    }

    void celebrate() {
        Ui.Confetti c = new Ui.Confetti(this);
        overlay.addView(c, new FrameLayout.LayoutParams(-1, -1));
        int[] loc = new int[2], ol = new int[2];
        ring.getLocationInWindow(loc); overlay.getLocationInWindow(ol);
        c.burst(loc[0] - ol[0] + ring.getWidth() / 2f, loc[1] - ol[1] + ring.getHeight() / 2f);
        heroTitle.setText("오늘 목표 완료!");
        heroSub.setText("정말 잘했어요 · 연속 " + Plan.streak(this, plans) + "일");
        ObjectAnimator.ofPropertyValuesHolder(ring, PropertyValuesHolder.ofFloat("scaleX", 1f, 1.2f, 1f),
                PropertyValuesHolder.ofFloat("scaleY", 1f, 1.2f, 1f)).setDuration(600).start();
    }

    void tick() {
        if (page == 0 && ring != null) {
            Plan cur = activePlan();
            String id = cur == null ? "" : cur.id;
            if (!id.equals(lastCur) && isToday()) { lastCur = id; renderList(0); }
            List<Plan> ps = Plan.forDay(plans, dayIndex());
            if (!(ps.size() > 0 && Plan.doneCount(this, ps, sel) == ps.size() && isToday())) updateHeroLive();
        }
        if (page == 1 && nowLine != null) positionNowLine();
    }

    // ───────────────────────── 시간표(주간 그리드) ─────────────────────────
    static final int GRID_START = 360, GRID_END = 1440;
    int hourH() { return dp(54); }

    void positionNowLine() {
        int m = Plan.minute(LocalTime.now());
        boolean vis = m >= GRID_START && m < GRID_END;
        nowLine.setVisibility(vis ? View.VISIBLE : View.GONE);
        nowLine.setTranslationY((m - GRID_START) * hourH() / 60f);
    }

    View buildGrid() {
        LinearLayout root = vbox();
        root.setPadding(dp(12), dp(14), dp(12), 0);
        LinearLayout head = hbox();
        head.addView(tv("주간 시간표", 22, Ui.INK, true), lp(0, -2, 1f));
        head.addView(tv("빈 곳 터치: 추가 · 블록: 수정", 11, Ui.MUTED, false));
        root.addView(head, lpm(-1, dp(36), 8, 0, 8, 6));

        LinearLayout days = new LinearLayout(this);
        days.addView(new View(this), lp(dp(34), 1));
        int todayIdx = LocalDate.now().getDayOfWeek().getValue() - 1;
        for (int i = 0; i < 7; i++) {
            TextView d = tv(Plan.DAYS[i], 12, i == todayIdx ? 0xFFFFFFFF : Ui.MUTED, true);
            d.setGravity(Gravity.CENTER);
            if (i == todayIdx) d.setBackground(Ui.rect(Ui.GREEN, dp(10)));
            days.addView(d, weightLp(1f, dp(26)));
        }
        root.addView(days, lpm(-1, dp(28), 0, 0, 0, 4));

        ScrollView sv = new ScrollView(this);
        sv.setVerticalScrollBarEnabled(false);
        sv.setClipToPadding(false); sv.setPadding(0, 0, 0, dp(96));
        final int total = (GRID_END - GRID_START) * hourH() / 60;
        LinearLayout body = new LinearLayout(this);
        FrameLayout labels = new FrameLayout(this);
        for (int h = GRID_START / 60; h < GRID_END / 60; h++) {
            TextView t = tv(String.valueOf(h), 10, Ui.MUTED, false);
            t.setGravity(Gravity.END);
            FrameLayout.LayoutParams p = new FrameLayout.LayoutParams(dp(28), -2);
            p.topMargin = (h * 60 - GRID_START) * hourH() / 60 - dp(6);
            labels.addView(t, p);
        }
        body.addView(labels, lp(dp(34), total));

        final FrameLayout cols = new FrameLayout(this);
        // 가로 눈금선
        View lines = new View(this) {
            final Paint ln = new Paint();
            { ln.setColor(Ui.LINE); ln.setStrokeWidth(dp(1)); }
            @Override protected void onDraw(android.graphics.Canvas c) {
                for (int h = 0; h <= (GRID_END - GRID_START) / 60; h++) {
                    float y = h * hourH();
                    c.drawLine(0, y, getWidth(), y, ln);
                }
            }
        };
        cols.addView(lines, new FrameLayout.LayoutParams(-1, -1));
        LinearLayout colRow = new LinearLayout(this);
        for (int i = 0; i < 7; i++) {
            final int di = i;
            final FrameLayout col = new FrameLayout(this);
            col.setPadding(dp(1), 0, dp(1), 0);
            final float[] lastY = {0};
            col.setOnTouchListener(new View.OnTouchListener() {
                public boolean onTouch(View v, MotionEvent e) { lastY[0] = e.getY(); return false; }
            });
            col.setOnClickListener(new View.OnClickListener() {
                public void onClick(View v) {
                    int m = GRID_START + (int) (lastY[0] / hourH() * 60);
                    openEdit(null, di, Math.min(1380, m / 30 * 30));
                }
            });
            int bi = 0;
            for (final Plan p : Plan.forDay(plans, i)) {
                FrameLayout.LayoutParams bp = new FrameLayout.LayoutParams(-1, Math.max(dp(18), (p.end - p.start) * hourH() / 60 - dp(2)));
                bp.topMargin = (p.start - GRID_START) * hourH() / 60 + dp(1);
                TextView b = tv(p.title, 10, Plan.FG[p.cat], true);
                b.setPadding(dp(4), dp(3), dp(2), dp(2));
                b.setBackground(Ui.rect(Plan.BG[p.cat], dp(8)));
                b.setEllipsize(android.text.TextUtils.TruncateAt.END);
                b.setMaxLines(Math.max(1, (p.end - p.start) / 25));
                b.setIncludeFontPadding(false);
                b.setOnClickListener(new View.OnClickListener() { public void onClick(View v) { openEdit(p, p.day, p.start); } });
                col.addView(b, bp);
                b.setScaleY(0f); b.setPivotY(0f); b.setAlpha(0f);
                b.animate().scaleY(1f).alpha(1f).setStartDelay(i * 50L + bi * 25L).setDuration(380)
                        .setInterpolator(new DecelerateInterpolator(1.6f)).start();
                bi++;
            }
            colRow.addView(col, new LinearLayout.LayoutParams(0, -1, 1f));
        }
        cols.addView(colRow, new FrameLayout.LayoutParams(-1, -1));
        nowLine = new View(this);
        nowLine.setBackgroundColor(Ui.CORAL);
        FrameLayout.LayoutParams nl = new FrameLayout.LayoutParams(-1, dp(2));
        cols.addView(nowLine, nl);
        positionNowLine();
        body.addView(cols, lp(0, total, 1f));
        sv.addView(body, new ViewGroup.LayoutParams(-1, total));
        root.addView(sv, lp(-1, 0, 1f));
        final int m0 = Math.max(GRID_START, Plan.minute(LocalTime.now()) - 60);
        final ScrollView fsv = sv;
        sv.post(new Runnable() { public void run() { fsv.smoothScrollTo(0, (m0 - GRID_START) * hourH() / 60); } });
        return root;
    }

    LinearLayout.LayoutParams weightLp(float w, int h) { return new LinearLayout.LayoutParams(0, h, w); }

    // ───────────────────────── 설정 ─────────────────────────
    View buildSettings() {
        ScrollView sv = new ScrollView(this);
        sv.setVerticalScrollBarEnabled(false);
        LinearLayout root = vbox();
        root.setPadding(dp(20), dp(18), dp(20), dp(24));
        sv.addView(root, new ViewGroup.LayoutParams(-1, -2));
        root.addView(tv("설정", 22, Ui.INK, true), lpm(-1, -2, 0, 0, 0, 14));
        int i = 0;

        LinearLayout c1 = card();
        final Switch sw = new Switch(this);
        sw.setText("전체 일정 알림"); sw.setTextSize(16); sw.setTextColor(Ui.INK);
        sw.setChecked(Plan.prefs(this).getBoolean("notifications", true));
        sw.setOnCheckedChangeListener(new CompoundButton.OnCheckedChangeListener() {
            public void onCheckedChanged(CompoundButton b, boolean on) {
                Plan.prefs(MainActivity.this).edit().putBoolean("notifications", on).apply();
                if (on) permissions();
            }
        });
        c1.addView(sw, lp(-1, dp(44)));
        c1.addView(tv("일정 시작 시간(또는 설정한 몇 분 전)에 알림을 보내요.", 12, Ui.MUTED, false));
        root.addView(c1, lpm(-1, -2, 0, 0, 0, 12)); Ui.rise(c1, i++, 20);

        LinearLayout c2 = card();
        c2.addView(actionRow("알림 권한 · 정확한 알람 설정", new Runnable() { public void run() { permissions(); } }));
        c2.addView(tv("정확한 시간에 알림을 받으려면 알림과 알람 권한을 허용해 주세요.", 12, Ui.MUTED, false), lpm(-1, -2, 0, 4, 0, 0));
        root.addView(c2, lpm(-1, -2, 0, 0, 0, 12)); Ui.rise(c2, i++, 20);

        LinearLayout c3 = card();
        c3.addView(actionRow("홈 화면에 위젯 추가", new Runnable() { public void run() { addWidget(); } }));
        c3.addView(tv("홈 화면 위젯에 지금 할 일, 남은 시간, 다음 일정이 보여요.", 12, Ui.MUTED, false), lpm(-1, -2, 0, 4, 0, 0));
        root.addView(c3, lpm(-1, -2, 0, 0, 0, 12)); Ui.rise(c3, i++, 20);

        LinearLayout c4 = card();
        TextView reset = actionRow("기본 시간표로 되돌리기", new Runnable() {
            public void run() {
                new AlertDialog.Builder(MainActivity.this).setMessage("편집한 일정이 모두 기본 시간표로 바뀝니다. 계속할까요?")
                        .setNegativeButton("취소", null)
                        .setPositiveButton("되돌리기", new DialogInterface.OnClickListener() {
                            public void onClick(DialogInterface d, int w) {
                                plans = Plan.defaults(); Plan.save(MainActivity.this, plans);
                                Reminder.refresh(MainActivity.this); toast("기본 시간표로 되돌렸어요.");
                            }
                        }).show();
            }
        });
        reset.setTextColor(Ui.CORAL);
        c4.addView(reset);
        root.addView(c4, lpm(-1, -2, 0, 0, 0, 12)); Ui.rise(c4, i++, 20);

        TextView ver = tv("주간 플래너 2.0", 12, Ui.MUTED, false);
        ver.setGravity(Gravity.CENTER);
        root.addView(ver, lpm(-1, -2, 0, 12, 0, 0));
        return sv;
    }

    LinearLayout card() {
        LinearLayout c = vbox();
        c.setPadding(dp(18), dp(14), dp(18), dp(14));
        c.setBackground(Ui.rect(0xFFFFFFFF, dp(20)));
        c.setElevation(dp(2));
        return c;
    }

    TextView actionRow(String label, final Runnable r) {
        TextView t = tv(label, 16, Ui.GREEN, true);
        t.setPadding(0, dp(8), 0, dp(8));
        Ui.press(t);
        t.setOnClickListener(new View.OnClickListener() { public void onClick(View v) { r.run(); } });
        return t;
    }

    void askPermissionsOnce() {
        if (!Plan.prefs(this).getBoolean("asked", false)) {
            Plan.prefs(this).edit().putBoolean("asked", true).apply();
            if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED)
                requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 1);
        }
    }

    void permissions() {
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 1);
            return;
        }
        AlarmManager am = (AlarmManager) getSystemService(ALARM_SERVICE);
        if (Build.VERSION.SDK_INT >= 31 && !am.canScheduleExactAlarms()) {
            try {
                startActivity(new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:" + getPackageName())));
            } catch (RuntimeException e) { toast("설정에서 알람 권한을 허용해 주세요."); }
            return;
        }
        toast("알림 설정을 확인했어요.");
    }

    @Override public void onRequestPermissionsResult(int code, String[] perms, int[] res) { Reminder.refresh(this); }

    void addWidget() {
        AppWidgetManager m = AppWidgetManager.getInstance(this);
        if (m.isRequestPinAppWidgetSupported()) m.requestPinAppWidget(new ComponentName(this, PlannerWidget.class), null, null);
        else Toast.makeText(this, "홈 화면을 길게 눌러 위젯을 추가하세요.", Toast.LENGTH_LONG).show();
    }

    // ───────────────────────── 바텀시트 ─────────────────────────
    Dialog sheet(View content) {
        final Dialog d = new Dialog(this, android.R.style.Theme_Translucent_NoTitleBar) {
            @Override public void onBackPressed() { closeSheet(this); }
        };
        final FrameLayout rootV = new FrameLayout(this);
        final ScrollView box = new ScrollView(this);
        box.setBackground(Ui.rect(0xFFFFFFFF, dp(28)));
        box.setVerticalScrollBarEnabled(false);
        box.setClickable(true);
        LinearLayout in = vbox();
        in.setPadding(dp(20), dp(10), dp(20), dp(20));
        View handle = new View(this);
        handle.setBackground(Ui.rect(0xFFD5DCD8, dp(2)));
        in.addView(handle, lpm(dp(40), dp(4), 0, 0, 0, 12));
        ((LinearLayout.LayoutParams) handle.getLayoutParams()).gravity = Gravity.CENTER_HORIZONTAL;
        in.addView(content);
        box.addView(in);
        rootV.addView(box, new FrameLayout.LayoutParams(-1, -2, Gravity.BOTTOM));
        rootV.setOnClickListener(new View.OnClickListener() { public void onClick(View v) { closeSheet(d); } });
        rootV.setTag(box);
        d.setContentView(rootV);
        Window w = d.getWindow();
        w.setLayout(-1, -1);
        w.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE);
        d.show();
        rootV.setBackgroundColor(0x00000000);
        ObjectAnimator.ofObject(rootV, "backgroundColor", new ArgbEvaluator(), 0x00000000, 0x73000000).setDuration(300).start();
        box.setVisibility(View.INVISIBLE);
        box.post(new Runnable() {
            public void run() {
                box.setTranslationY(box.getHeight()); box.setVisibility(View.VISIBLE);
                box.animate().translationY(0).setDuration(380).setInterpolator(new DecelerateInterpolator(2.2f)).start();
            }
        });
        return d;
    }

    void closeSheet(final Dialog d) {
        if (d == null || !d.isShowing()) return;
        ViewGroup content = (ViewGroup) d.findViewById(android.R.id.content);
        final View rootV = content.getChildAt(0);
        View box = (View) rootV.getTag();
        box.animate().translationY(box.getHeight()).setDuration(240).setInterpolator(new AccelerateInterpolator())
                .withEndAction(new Runnable() { public void run() { d.dismiss(); } }).start();
        ObjectAnimator.ofObject(rootV, "backgroundColor", new ArgbEvaluator(), 0x73000000, 0x00000000).setDuration(240).start();
    }

    TextView chip(String s) {
        TextView t = tv(s, 14, Ui.INK, true);
        t.setGravity(Gravity.CENTER);
        t.setPadding(dp(14), dp(8), dp(14), dp(8));
        Ui.press(t);
        return t;
    }

    void styleChip(TextView t, boolean on, int fg, int bg, boolean bounce) {
        t.setBackground(Ui.rect(on ? fg : bg, dp(20)));
        t.setTextColor(on ? 0xFFFFFFFF : fg);
        if (bounce && on) Ui.pop(t);
    }

    TextView label(String s) { TextView t = tv(s, 12, Ui.MUTED, true); t.setPadding(0, dp(14), 0, dp(6)); return t; }

    void openEdit(final Plan p, int day, int startMin) {
        final LinearLayout c = vbox();
        c.addView(tv(p == null ? "일정 추가" : "일정 수정", 20, Ui.INK, true));
        final EditText name = new EditText(this);
        name.setHint("일정 이름"); name.setSingleLine(true); name.setTextSize(17);
        name.setBackground(Ui.rect(Ui.PAPER, dp(14)));
        name.setPadding(dp(16), dp(12), dp(16), dp(12));
        if (p != null) name.setText(p.title);
        c.addView(name, lpm(-1, -2, 0, 12, 0, 0));

        final int[] st = {p != null ? p.day : day, p != null ? p.cat : 2, p != null ? p.start : startMin,
                p != null ? p.end : Math.min(1440, startMin + 60), p != null ? leadIndex(p.lead) : 0};
        final boolean[] alarm = {p == null || p.alarm};

        c.addView(label("요일"));
        LinearLayout dr = new LinearLayout(this);
        final TextView[] dc = new TextView[7];
        for (int i = 0; i < 7; i++) {
            final int idx = i;
            dc[i] = chip(Plan.DAYS[i]);
            dc[i].setPadding(0, dp(8), 0, dp(8));
            styleChip(dc[i], st[0] == i, Ui.GREEN, 0xFFEEF3F0, false);
            dc[i].setOnClickListener(new View.OnClickListener() {
                public void onClick(View v) {
                    st[0] = idx;
                    for (int k = 0; k < 7; k++) styleChip(dc[k], k == idx, Ui.GREEN, 0xFFEEF3F0, k == idx);
                }
            });
            dr.addView(dc[i], chipLp());
        }
        c.addView(dr);

        c.addView(label("과목 · 색상"));
        HorizontalScrollView hs = new HorizontalScrollView(this);
        hs.setHorizontalScrollBarEnabled(false);
        LinearLayout cr = new LinearLayout(this);
        final TextView[] cc = new TextView[7];
        for (int i = 0; i < 7; i++) {
            final int idx = i;
            cc[i] = chip(Plan.CATS[i]);
            styleChip(cc[i], st[1] == i, Plan.FG[i], Plan.BG[i], false);
            cc[i].setOnClickListener(new View.OnClickListener() {
                public void onClick(View v) {
                    st[1] = idx;
                    for (int k = 0; k < 7; k++) styleChip(cc[k], k == idx, Plan.FG[k], Plan.BG[k], k == idx);
                }
            });
            cr.addView(cc[i], lpm(-2, -2, 0, 0, 6, 0));
        }
        hs.addView(cr);
        c.addView(hs);

        c.addView(label("시간"));
        final LinearLayout tr = new LinearLayout(this);
        final TextView[] tt = new TextView[2];
        for (int i = 0; i < 2; i++) {
            final int idx = i + 2;
            tt[i] = tv("", 15, Ui.INK, true);
            tt[i].setGravity(Gravity.CENTER);
            tt[i].setBackground(Ui.rect(Ui.PAPER, dp(14)));
            tt[i].setPadding(0, dp(12), 0, dp(12));
            Ui.press(tt[i]);
            final int ii = i;
            tt[i].setOnClickListener(new View.OnClickListener() {
                public void onClick(View v) {
                    int cur = st[idx] >= 1440 ? 1439 : st[idx];
                    new TimePickerDialog(MainActivity.this, new TimePickerDialog.OnTimeSetListener() {
                        public void onTimeSet(android.widget.TimePicker tp, int h, int m) {
                            st[idx] = h * 60 + m;
                            if (idx == 3 && st[idx] == 0) st[idx] = 1440;
                            tt[ii].setText((ii == 0 ? "시작  " : "종료  ") + Plan.time(st[idx]));
                            Ui.pop(tt[ii]);
                        }
                    }, cur / 60, cur % 60, false).show();
                }
            });
            tr.addView(tt[i], halfLp(i));
        }
        tt[0].setText("시작  " + Plan.time(st[2]));
        tt[1].setText("종료  " + Plan.time(st[3]));
        c.addView(tr);

        LinearLayout ar = hbox();
        ar.addView(tv("일정 알림", 16, Ui.INK, true), lp(0, -2, 1f));
        final Switch sw = new Switch(this);
        sw.setChecked(alarm[0]);
        ar.addView(sw);
        c.addView(ar, lpm(-1, dp(48), 0, 10, 0, 0));
        final HorizontalScrollView lh = new HorizontalScrollView(this);
        lh.setHorizontalScrollBarEnabled(false);
        LinearLayout lr = new LinearLayout(this);
        String[] ln = {"정각", "5분 전", "10분 전", "15분 전", "30분 전"};
        final TextView[] lc = new TextView[5];
        for (int i = 0; i < 5; i++) {
            final int idx = i;
            lc[i] = chip(ln[i]);
            styleChip(lc[i], st[4] == i, Ui.GREEN, 0xFFEEF3F0, false);
            lc[i].setOnClickListener(new View.OnClickListener() {
                public void onClick(View v) {
                    st[4] = idx;
                    for (int k = 0; k < 5; k++) styleChip(lc[k], k == idx, Ui.GREEN, 0xFFEEF3F0, k == idx);
                }
            });
            lr.addView(lc[i], lpm(-2, -2, 0, 0, 6, 0));
        }
        lh.addView(lr);
        lh.setVisibility(alarm[0] ? View.VISIBLE : View.GONE);
        c.addView(lh);
        sw.setOnCheckedChangeListener(new CompoundButton.OnCheckedChangeListener() {
            public void onCheckedChanged(CompoundButton b, boolean on) {
                alarm[0] = on;
                if (on) { lh.setAlpha(0f); lh.setVisibility(View.VISIBLE); lh.animate().alpha(1f).setDuration(250).start(); }
                else lh.setVisibility(View.GONE);
            }
        });

        LinearLayout btn = hbox();
        final Dialog[] dref = new Dialog[1];
        if (p != null) {
            TextView del = tv("삭제", 15, Ui.CORAL, true);
            del.setGravity(Gravity.CENTER);
            del.setPadding(dp(16), dp(14), dp(16), dp(14));
            Ui.press(del);
            del.setOnClickListener(new View.OnClickListener() {
                public void onClick(View v) {
                    new AlertDialog.Builder(MainActivity.this).setMessage("이 일정을 삭제할까요?").setNegativeButton("취소", null)
                            .setPositiveButton("삭제", new DialogInterface.OnClickListener() {
                                public void onClick(DialogInterface di, int w) {
                                    plans.remove(p); persist(); closeSheet(dref[0]);
                                }
                            }).show();
                }
            });
            btn.addView(del);
        }
        View sp = new View(this);
        btn.addView(sp, lp(0, 1, 1f));
        TextView cancel = tv("취소", 15, Ui.MUTED, true);
        cancel.setPadding(dp(18), dp(14), dp(18), dp(14));
        Ui.press(cancel);
        cancel.setOnClickListener(new View.OnClickListener() { public void onClick(View v) { closeSheet(dref[0]); } });
        btn.addView(cancel);
        TextView save = tv("저장", 15, 0xFFFFFFFF, true);
        save.setGravity(Gravity.CENTER);
        save.setPadding(dp(30), dp(14), dp(30), dp(14));
        save.setBackground(Ui.rect(Ui.GREEN, dp(24)));
        Ui.press(save);
        save.setOnClickListener(new View.OnClickListener() {
            public void onClick(View v) {
                String title = name.getText().toString().trim();
                if (title.isEmpty()) { toast("일정 이름을 입력해 주세요."); Ui.shake(name); return; }
                if (st[3] <= st[2]) { toast("종료 시간이 시작 시간보다 늦어야 해요."); Ui.shake(tr); return; }
                for (Plan o : plans) {
                    if (o != p && o.day == st[0] && o.start < st[3] && o.end > st[2]) {
                        toast("다른 일정(" + o.title + ")과 시간이 겹칩니다."); Ui.shake(tr); return;
                    }
                }
                Plan t = p != null ? p : new Plan(title, 0, 0, 0, 0);
                t.title = title; t.day = st[0]; t.cat = st[1]; t.start = st[2]; t.end = st[3];
                t.alarm = alarm[0]; t.lead = Plan.LEADS[st[4]];
                if (p == null) plans.add(t);
                if (page == 0) sel = Plan.weekStart(sel).plusDays(t.day);
                persist();
                closeSheet(dref[0]);
            }
        });
        btn.addView(save);
        c.addView(btn, lpm(-1, -2, 0, 18, 0, 0));
        dref[0] = sheet(c);
    }

    LinearLayout.LayoutParams chipLp() { LinearLayout.LayoutParams l = new LinearLayout.LayoutParams(0, -2, 1f); l.setMargins(dp(2), 0, dp(2), 0); return l; }
    LinearLayout.LayoutParams halfLp(int i) { LinearLayout.LayoutParams l = new LinearLayout.LayoutParams(0, -2, 1f); l.setMargins(i == 0 ? 0 : dp(8), 0, 0, 0); return l; }

    int leadIndex(int lead) {
        for (int i = 0; i < Plan.LEADS.length; i++) if (Plan.LEADS[i] == lead) return i;
        return 0;
    }

    void persist() {
        Plan.sort(plans);
        Plan.save(this, plans);
        Reminder.refresh(this);
        refreshPage();
    }

    void openMemo(final Plan p, final LocalDate d) {
        LinearLayout c = vbox();
        c.addView(tv(d.getMonthValue() + "월 " + d.getDayOfMonth() + "일 · " + p.title, 18, Ui.GREEN, true));
        c.addView(tv("공부 기록", 12, Ui.MUTED, true), lpm(-2, -2, 0, 4, 0, 0));
        final EditText e = new EditText(this);
        e.setHint("공부한 내용, 틀린 문제, 복습할 내용…");
        e.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_MULTI_LINE | InputType.TYPE_TEXT_FLAG_CAP_SENTENCES);
        e.setMinLines(4); e.setGravity(Gravity.TOP); e.setTextSize(16);
        e.setBackground(Ui.rect(Ui.PAPER, dp(14)));
        e.setPadding(dp(16), dp(12), dp(16), dp(12));
        e.setText(Plan.prefs(this).getString(Plan.memoKey(p, d), ""));
        c.addView(e, lpm(-1, -2, 0, 12, 0, 0));
        final Dialog[] dref = new Dialog[1];
        TextView save = tv("저장", 15, 0xFFFFFFFF, true);
        save.setGravity(Gravity.CENTER);
        save.setPadding(0, dp(14), 0, dp(14));
        save.setBackground(Ui.rect(Ui.GREEN, dp(24)));
        Ui.press(save);
        save.setOnClickListener(new View.OnClickListener() {
            public void onClick(View v) {
                Plan.prefs(MainActivity.this).edit().putString(Plan.memoKey(p, d), e.getText().toString().trim()).apply();
                closeSheet(dref[0]);
                refreshPageKeepScroll();
            }
        });
        c.addView(save, lpm(-1, -2, 0, 14, 0, 0));
        dref[0] = sheet(c);
    }

    void refreshPageKeepScroll() { if (page == 0) renderList(0); }
}
