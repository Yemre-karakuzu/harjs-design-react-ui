"use client";

import React, { ChangeEvent, FocusEvent, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Input from "..";
import IProps from "./IProps";
import { formatDecimalText } from "../helpers";
import type { IDecimalFormat, IDecimalText } from "../helpers";
import NUMBER from "../../../../libs/infrastructure/shared/NUMBER";
import Utils from "../../../../libs/infrastructure/shared/Utils";

const FormattedDecimal: React.FC<IProps> = ({
  variant,
  color,
  locale = "tr-TR",
  digits,
  validation,
  ...attributes
}) => {
  // refs
  const _input = useRef<HTMLInputElement | null>(null);
  // Son yazılan değer; üst bileşen aynısını geri verirse yazılmakta olan metin bozulmaz
  const _typed = useRef<string | null>(null);
  // Alana henüz yerleştirilmemiş metin ve imleç
  const _pending = useRef<IDecimalText | null>(null);

  // states
  const [innerValue, setInnerValue] = useState<string>("");

  // hooks
  // digits çoğunlukla satır içi nesne olarak verilir; nesne değil sınırları izlenir
  const minimum = digits?.minimum;
  const maximum = digits?.maximum;
  const formatter = useMemo(() => NUMBER.Decimal(locale, { minimum, maximum }), [locale, minimum, maximum]);
  const decimalFormat = useMemo<IDecimalFormat>(() => {
    const integerFormatter = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 });
    const parts = new Intl.NumberFormat(locale).formatToParts(1000.1);
    const { minimumFractionDigits, maximumFractionDigits } = formatter.resolvedOptions();

    return {
      group: parts.find((part) => part.type === "group")?.value ?? ",",
      decimal: parts.find((part) => part.type === "decimal")?.value ?? ".",
      digits: { minimum: minimumFractionDigits ?? 0, maximum: maximumFractionDigits ?? 2 },
      formatInteger: (integer) => integerFormatter.format(BigInt(integer)),
    };
  }, [locale, formatter]);

  // methods
  const handleClick = () => {
    const input = _input.current;
    if (!input) return;

    const caret = input.selectionStart ?? 0;
    input.setSelectionRange(caret, caret + 1);
  };

  const handleKeyUp = (event: React.KeyboardEvent<HTMLInputElement>) => {
    const input = _input.current;
    if (!input) return;

    const caret = input.selectionStart ?? 0;

    if (event.code === "ArrowRight") {
      input.setSelectionRange(caret, caret + 1);
    } else if (event.code === "ArrowLeft" && caret > 0) {
      input.setSelectionRange(caret - 1, caret);
    } else if (["ArrowUp", "ArrowDown"].includes(event.code)) {
      input.setSelectionRange(caret, caret + 1);
    }
  };

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const raw = event.target.value;
    const next = formatDecimalText(raw, _input.current?.selectionStart ?? raw.length, decimalFormat, innerValue);

    _typed.current = next.value;
    _pending.current = next;
    // Input ham metni kendi state'inde tutar. Biçimli metin öncekiyle aynı kalsa da ("5" → "5a") Input'un
    // güncellenmesi için önce ham metin verilir, biçimlisi boyamadan önce layout effect'te yazılır.
    setInnerValue(raw);

    attributes.onChange?.({
      ...event,
      target: {
        ...event.target,
        value: next.value,
      },
    });
  };

  // Alandan çıkınca yarım kalan metin ("12,") düzgün biçimini alır
  const handleBlur = (event: FocusEvent<HTMLInputElement>) => {
    if (_typed.current) setInnerValue(formatter.format(Number(_typed.current)));
    _typed.current = null;

    attributes.onBlur?.(event);
  };

  // useEffects
  // Yazılan metni biçimlisiyle değiştir ve imleci yerine koy; aksi halde tarayıcı imleci sona atar
  useLayoutEffect(() => {
    const input = _input.current;
    const pending = _pending.current;
    if (!input || !pending) return;

    if (innerValue !== pending.text) {
      setInnerValue(pending.text);
      return;
    }

    _pending.current = null;
    input.value = pending.text;
    if (document.activeElement === input) input.setSelectionRange(pending.caret, pending.caret);
  }, [innerValue]);

  // Değer dışarıdan değişince metni güncelle; yazılan değer geri geldiyse metne dokunma
  useEffect(() => {
    const isEmpty = Utils.IsNullOrEmpty(attributes.value);
    if (!isEmpty && _typed.current && Number(attributes.value) === Number(_typed.current)) return;

    _typed.current = null;
    _pending.current = null;
    setInnerValue(isEmpty ? "" : formatter.format(Number(attributes.value)));
  }, [attributes.value, formatter]);

  return (
    <Input
      ref={_input}
      variant={variant}
      color={color}
      {...attributes}
      value={innerValue}
      type="text"
      inputMode="decimal"
      onChange={(event) => {
        if (attributes.disabled) return;

        handleChange(event);
      }}
      onBlur={handleBlur}
      onClick={handleClick}
      onKeyUp={handleKeyUp}
      validation={validation}
    />
  );
};

FormattedDecimal.displayName = "Input.FormattedDecimal";
export default FormattedDecimal;
