package com.jinwoo.planner;

import android.animation.*;
import android.content.Context;
import android.graphics.*;
import android.graphics.drawable.GradientDrawable;
import android.view.*;
import android.view.animation.*;
import java.util.Random;

/** 작은 UI 도우미 + 모션이 있는 커스텀 뷰 */
class Ui {
    static final int INK = 0xFF1B2420, GREEN = 0xFF1F6F54, DEEP = 0xFF17503D, PAPER = 0xFFF4F7F5,
            MUTED = 0xFF7B8782, LINE = 0xFFE3E9E6, CORAL = 0xFFE5604D, AMBER = 0xFFF2A33A;

    static int dp(Context c, float v) { return (int) (c.getResources().getDisplayMetrics().density * v + 0.5f); }

    static GradientDrawable rect(int color, float radiusPx) {
        GradientDrawable g = new GradientDrawable();
        g.setColor(color); g.setCornerRadius(radiusPx);
        return g;
    }

    /** 누르면 살짝 작아졌다가 튕겨 돌아오는 손맛 (클릭은 그대로 전달) */
    static void press(View v) {
        v.setOnTouchListener(new View.OnTouchListener() {
            public boolean onTouch(View view, MotionEvent e) {
                switch (e.getActionMasked()) {
                    case MotionEvent.ACTION_DOWN:
                        view.animate().scaleX(0.96f).scaleY(0.96f).setDuration(90).setInterpolator(new DecelerateInterpolator()).start();
                        break;
                    case MotionEvent.ACTION_UP: case MotionEvent.ACTION_CANCEL:
                        view.animate().scaleX(1f).scaleY(1f).setDuration(260).setInterpolator(new OvershootInterpolator(3f)).start();
                        break;
                }
                return false;
            }
        });
    }

    static void pop(View v) {
        v.setScaleX(0.82f); v.setScaleY(0.82f);
        v.animate().scaleX(1f).scaleY(1f).setDuration(320).setInterpolator(new OvershootInterpolator(3.5f)).start();
    }

    static void shake(View v) {
        ObjectAnimator a = ObjectAnimator.ofFloat(v, "translationX", 0, -14, 14, -10, 10, -5, 5, 0);
        a.setDuration(380); a.start();
    }

    /** 위에서부터 차례로 떠오르는 등장 모션 */
    static void rise(View v, int index, float fromDp) {
        v.setAlpha(0f); v.setTranslationY(dp(v.getContext(), fromDp));
        v.animate().alpha(1f).translationY(0).setStartDelay(Math.min(index, 12) * 45L).setDuration(380)
                .setInterpolator(new DecelerateInterpolator(1.6f)).start();
    }

    // ───────────── 진행 링 ─────────────
    static class Ring extends View {
        float p, shown; String sub = "";
        final Paint track = new Paint(Paint.ANTI_ALIAS_FLAG), arc = new Paint(Paint.ANTI_ALIAS_FLAG), txt = new Paint(Paint.ANTI_ALIAS_FLAG);
        final RectF r = new RectF();
        ValueAnimator anim;

        Ring(Context c) {
            super(c);
            float w = dp(c, 7);
            track.setStyle(Paint.Style.STROKE); track.setStrokeWidth(w); track.setColor(0x33FFFFFF);
            arc.setStyle(Paint.Style.STROKE); arc.setStrokeWidth(w); arc.setStrokeCap(Paint.Cap.ROUND); arc.setColor(0xFFFFFFFF);
            txt.setColor(0xFFFFFFFF); txt.setTextAlign(Paint.Align.CENTER); txt.setFakeBoldText(true); txt.setTextSize(dp(c, 18));
        }

        void set(float target, String label, boolean animate) {
            p = target; sub = label;
            if (anim != null) anim.cancel();
            if (!animate) { shown = target; invalidate(); return; }
            anim = ValueAnimator.ofFloat(shown, target);
            anim.setDuration(700); anim.setInterpolator(new DecelerateInterpolator(2f));
            anim.addUpdateListener(new ValueAnimator.AnimatorUpdateListener() {
                public void onAnimationUpdate(ValueAnimator a) { shown = (Float) a.getAnimatedValue(); invalidate(); }
            });
            anim.start();
        }

        @Override protected void onDraw(Canvas c) {
            float pad = track.getStrokeWidth() / 2f + 1;
            r.set(pad, pad, getWidth() - pad, getHeight() - pad);
            c.drawOval(r, track);
            c.drawArc(r, -90, 360f * shown, false, arc);
            c.drawText(sub, getWidth() / 2f, getHeight() / 2f + txt.getTextSize() * 0.35f, txt);
        }
    }

    // ───────────── 체크 버튼 ─────────────
    static class Check extends View {
        float t; boolean on; int color = GREEN;
        final Paint ring = new Paint(Paint.ANTI_ALIAS_FLAG), fill = new Paint(Paint.ANTI_ALIAS_FLAG), tick = new Paint(Paint.ANTI_ALIAS_FLAG);
        final Path path = new Path(), part = new Path();
        ValueAnimator anim;

        Check(Context c) {
            super(c);
            ring.setStyle(Paint.Style.STROKE); ring.setStrokeWidth(dp(c, 2)); ring.setColor(0xFFC9D3CE);
            tick.setStyle(Paint.Style.STROKE); tick.setStrokeWidth(dp(c, 2.6f)); tick.setColor(0xFFFFFFFF);
            tick.setStrokeCap(Paint.Cap.ROUND); tick.setStrokeJoin(Paint.Join.ROUND);
        }

        void set(boolean v, int col, boolean animate) {
            on = v; color = col; fill.setColor(col);
            if (anim != null) anim.cancel();
            float to = v ? 1f : 0f;
            if (!animate) { t = to; invalidate(); return; }
            anim = ValueAnimator.ofFloat(t, to);
            anim.setDuration(v ? 520 : 200);
            anim.setInterpolator(v ? new OvershootInterpolator(2.4f) : new DecelerateInterpolator());
            anim.addUpdateListener(new ValueAnimator.AnimatorUpdateListener() {
                public void onAnimationUpdate(ValueAnimator a) { t = (Float) a.getAnimatedValue(); invalidate(); }
            });
            anim.start();
        }

        @Override protected void onDraw(Canvas c) {
            float w = getWidth(), cx = w / 2f, cy = getHeight() / 2f, rad = w / 2f - ring.getStrokeWidth();
            ring.setAlpha(on ? 0 : 255);
            c.drawCircle(cx, cy, rad, ring);
            if (t > 0f) c.drawCircle(cx, cy, rad * Math.max(0f, t) + ring.getStrokeWidth() / 2f * Math.min(1f, t), fill);
            float k = Math.max(0f, Math.min(1f, (t - 0.25f) / 0.6f));
            if (k > 0f) {
                path.reset();
                path.moveTo(w * 0.29f, w * 0.52f); path.lineTo(w * 0.44f, w * 0.67f); path.lineTo(w * 0.72f, w * 0.36f);
                PathMeasure pm = new PathMeasure(path, false);
                part.reset(); pm.getSegment(0, pm.getLength() * k, part, true);
                c.drawPath(part, tick);
            }
        }
    }

    // ───────────── 폭죽 ─────────────
    static class Confetti extends View {
        final float[] x = new float[70], y = new float[70], vx = new float[70], vy = new float[70], rot = new float[70], sz = new float[70];
        final int[] col = new int[70];
        final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        float t; ValueAnimator anim;
        static final int[] COLORS = {0xFFF2A33A, 0xFF3A63C8, 0xFFC0507A, 0xFF2F7D5B, 0xFF8A5BC4, 0xFF1E8A94, 0xFFE5604D};

        Confetti(Context c) { super(c); setClickable(false); }

        void burst(float ox, float oy) {
            Random r = new Random();
            float d = getResources().getDisplayMetrics().density;
            for (int i = 0; i < x.length; i++) {
                x[i] = ox; y[i] = oy;
                double a = Math.toRadians(-90 + (r.nextFloat() - 0.5f) * 150);
                float s = (260 + r.nextFloat() * 520) * d;
                vx[i] = (float) Math.cos(a) * s; vy[i] = (float) Math.sin(a) * s;
                rot[i] = r.nextFloat() * 360; sz[i] = (4 + r.nextFloat() * 5) * d;
                col[i] = COLORS[r.nextInt(COLORS.length)];
            }
            if (anim != null) anim.cancel();
            anim = ValueAnimator.ofFloat(0, 1.6f);
            anim.setDuration(1600); anim.setInterpolator(new LinearInterpolator());
            anim.addUpdateListener(new ValueAnimator.AnimatorUpdateListener() {
                public void onAnimationUpdate(ValueAnimator a) { t = (Float) a.getAnimatedValue(); invalidate(); }
            });
            anim.addListener(new AnimatorListenerAdapter() {
                public void onAnimationEnd(Animator a) { ViewGroup g = (ViewGroup) getParent(); if (g != null) g.removeView(Confetti.this); }
            });
            anim.start();
        }

        @Override protected void onDraw(Canvas c) {
            float g = 900 * getResources().getDisplayMetrics().density;
            for (int i = 0; i < x.length; i++) {
                float px = x[i] + vx[i] * t, py = y[i] + vy[i] * t + 0.5f * g * t * t;
                p.setColor(col[i]); p.setAlpha((int) (255 * Math.max(0f, 1f - t / 1.6f)));
                c.save(); c.rotate(rot[i] + t * 420, px, py);
                c.drawRect(px - sz[i], py - sz[i] / 2, px + sz[i], py + sz[i] / 2, p);
                c.restore();
            }
        }
    }
}
