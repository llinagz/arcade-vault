"use client";

import { useCallback, useEffect, useRef } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import type { TouchButton, TouchSlot } from "@/app/_games/types";

const DPAD_SLOTS: TouchSlot[] = ["up", "left", "right", "down"];
const ACTION_SLOTS: TouchSlot[] = ["a", "b"];

// Los motores leen `e.code`; `key` se rellena por compatibilidad.
function dispatchKey(type: "keydown" | "keyup", code: string) {
  window.dispatchEvent(
    new KeyboardEvent(type, {
      code,
      key: code === "Space" ? " " : code,
      bubbles: true,
      cancelable: true,
      repeat: false,
    }),
  );
}

type TouchPadProps = {
  controls: TouchButton[];
  disabled?: boolean;
};

export function TouchPad({ controls, disabled = false }: TouchPadProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const disabledRef = useRef(disabled);
  // pointerId -> code que sostiene ese dedo (null si está fuera de un botón).
  const pointersRef = useRef(new Map<number, string | null>());
  // code -> número de dedos que lo mantienen: solo el 0→1 y el 1→0 emiten tecla.
  const countsRef = useRef(new Map<string, number>());

  // Marca el botón como pulsado para el estilo (`:active` no sigue al dedo
  // cuando se desliza entre botones con la captura de puntero).
  const markPressed = useCallback((code: string, on: boolean) => {
    rootRef.current
      ?.querySelectorAll<HTMLElement>(`[data-code="${code}"]`)
      .forEach((el) => {
        if (on) el.dataset.pressed = "true";
        else delete el.dataset.pressed;
      });
  }, []);

  const press = useCallback(
    (code: string) => {
      const n = countsRef.current.get(code) ?? 0;
      countsRef.current.set(code, n + 1);
      if (n === 0) {
        markPressed(code, true);
        dispatchKey("keydown", code);
      }
    },
    [markPressed],
  );

  const release = useCallback(
    (code: string) => {
      const n = countsRef.current.get(code) ?? 0;
      if (n <= 0) return;
      if (n === 1) {
        countsRef.current.delete(code);
        markPressed(code, false);
        dispatchKey("keyup", code);
      } else {
        countsRef.current.set(code, n - 1);
      }
    },
    [markPressed],
  );

  const releaseAll = useCallback(() => {
    pointersRef.current.clear();
    for (const code of countsRef.current.keys()) {
      markPressed(code, false);
      dispatchKey("keyup", code);
    }
    countsRef.current.clear();
  }, [markPressed]);

  // Con `disabled` (pausa o fin de partida) se suelta todo lo pulsado.
  useEffect(() => {
    disabledRef.current = disabled;
    if (disabled) releaseAll();
  }, [disabled, releaseAll]);

  // Ocultar la pestaña y desmontar también sueltan todo.
  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) releaseAll();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      releaseAll();
    };
  }, [releaseAll]);

  const codeAt = (x: number, y: number): string | null => {
    const el = document.elementFromPoint(x, y);
    const btn = el?.closest<HTMLElement>("[data-code]");
    if (!btn || !rootRef.current?.contains(btn)) return null;
    return btn.dataset.code ?? null;
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    // Evita foco, selección y gestos del navegador sobre el pad.
    e.preventDefault();
    if (disabledRef.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const code = codeAt(e.clientX, e.clientY);
    pointersRef.current.set(e.pointerId, code);
    if (code) press(code);
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!pointersRef.current.has(e.pointerId)) return;
    const prev = pointersRef.current.get(e.pointerId) ?? null;
    const next = codeAt(e.clientX, e.clientY);
    if (next === prev) return;
    if (prev) release(prev);
    pointersRef.current.set(e.pointerId, next);
    if (next) press(next);
  };

  const onPointerEnd = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!pointersRef.current.has(e.pointerId)) return;
    const prev = pointersRef.current.get(e.pointerId) ?? null;
    pointersRef.current.delete(e.pointerId);
    if (prev) release(prev);
  };

  const bySlot = (slots: TouchSlot[]) =>
    slots
      .map((slot) => controls.find((c) => c.slot === slot))
      .filter((c): c is TouchButton => !!c);

  const dpad = bySlot(DPAD_SLOTS);
  const actions = bySlot(ACTION_SLOTS);

  const renderButton = (c: TouchButton) => (
    <button
      key={c.slot}
      type="button"
      tabIndex={-1}
      className="touch-btn"
      data-slot={c.slot}
      data-code={c.code}
      aria-label={c.ariaLabel}
    >
      {c.label}
    </button>
  );

  return (
    <div
      ref={rootRef}
      className="touch-pad"
      data-disabled={disabled || undefined}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      onLostPointerCapture={onPointerEnd}
      onContextMenu={(e) => e.preventDefault()}
    >
      {dpad.length > 0 && (
        <div className="touch-pad-dpad">{dpad.map(renderButton)}</div>
      )}
      {actions.length > 0 && (
        <div className="touch-pad-actions">{actions.map(renderButton)}</div>
      )}
    </div>
  );
}
