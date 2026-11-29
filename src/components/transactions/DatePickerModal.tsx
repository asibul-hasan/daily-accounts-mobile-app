import React, { useState, useEffect, useMemo } from 'react';
import {
  Modal,
  View,
  Text,
  Pressable,
  StyleSheet,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { colors, radius, spacing, typography, shadow } from '@/constants/theme';
import { formatMonthYear, todayStr } from '@/utils/format';
import i18n from '@/i18n';

interface DatePickerModalProps {
  visible: boolean;
  value: string; // YYYY-MM-DD
  language?: 'en' | 'bn';
  onSelect: (dateStr: string) => void;
  onClose: () => void;
}

const WEEKDAYS_EN = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const WEEKDAYS_BN = ['রবি', 'সোম', 'মঙ্গল', 'বুধ', 'বৃহ', 'শুক্র', 'শনি'];

function parseYearMonth(dateStr: string): { year: number; month: number } {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (match) {
    return { year: Number(match[1]), month: Number(match[2]) - 1 };
  }
  const now = new Date();
  return { year: now.getFullYear(), month: now.getMonth() };
}

function toDateStr(year: number, month: number, day: number): string {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function DatePickerModal({
  visible,
  value,
  language = 'en',
  onSelect,
  onClose,
}: DatePickerModalProps) {
  const initial = parseYearMonth(value);
  const [viewYear, setViewYear] = useState(initial.year);
  const [viewMonth, setViewMonth] = useState(initial.month);

  useEffect(() => {
    if (visible) {
      const parsed = parseYearMonth(value);
      setViewYear(parsed.year);
      setViewMonth(parsed.month);
    }
  }, [visible, value]);

  const cells = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const result: Array<number | null> = [];
    for (let i = 0; i < firstDay; i++) result.push(null);
    for (let d = 1; d <= daysInMonth; d++) result.push(d);
    while (result.length % 7 !== 0) result.push(null);
    return result;
  }, [viewYear, viewMonth]);

  const weekdays = language === 'bn' ? WEEKDAYS_BN : WEEKDAYS_EN;
  const today = todayStr();

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={[styles.sheet, shadow.md]} onPress={() => {}}>
          <View style={styles.header}>
            <Pressable
              onPress={goPrevMonth}
              style={styles.navBtn}
              accessibilityLabel="Previous month"
            >
              <Feather name="chevron-left" size={18} color={colors.textPrimary} />
            </Pressable>
            <Text style={styles.monthTitle}>
              {formatMonthYear(viewYear, viewMonth, language)}
            </Text>
            <Pressable
              onPress={goNextMonth}
              style={styles.navBtn}
              accessibilityLabel="Next month"
            >
              <Feather name="chevron-right" size={18} color={colors.textPrimary} />
            </Pressable>
          </View>

          <View style={styles.weekdayRow}>
            {weekdays.map((day) => (
              <View key={day} style={styles.cellBox}>
                <Text style={styles.weekdayText}>{day}</Text>
              </View>
            ))}
          </View>

          <View style={styles.grid}>
            {cells.map((day, idx) => {
              if (day === null) {
                return <View key={`empty-${idx}`} style={styles.cellBox} />;
              }
              const cellDateStr = toDateStr(viewYear, viewMonth, day);
              const isSelected = cellDateStr === value;
              const isToday = cellDateStr === today;

              return (
                <View key={cellDateStr} style={styles.cellBox}>
                  <Pressable
                    onPress={() => {
                      onSelect(cellDateStr);
                      onClose();
                    }}
                    style={[
                      styles.dayBtn,
                      isToday && !isSelected && styles.dayBtnToday,
                      isSelected && styles.dayBtnSelected,
                    ]}
                  >
                    <Text
                      style={[
                        styles.dayText,
                        isToday && !isSelected && styles.dayTextToday,
                        isSelected && styles.dayTextSelected,
                      ]}
                    >
                      {day}
                    </Text>
                  </Pressable>
                </View>
              );
            })}
          </View>

          <View style={styles.footer}>
            <Pressable
              onPress={() => {
                onSelect(today);
                onClose();
              }}
              style={styles.footerBtn}
            >
              <Text style={styles.todayAction}>{i18n.t('today')}</Text>
            </Pressable>
            <Pressable onPress={onClose} style={styles.footerBtn}>
              <Text style={styles.cancelAction}>{i18n.t('cancel')}</Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  sheet: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: spacing.base,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  navBtn: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.raised,
  },
  monthTitle: {
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.medium,
    color: colors.textPrimary,
  },
  weekdayRow: {
    flexDirection: 'row',
    marginBottom: spacing.xs,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  cellBox: {
    width: '14.2857%',
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekdayText: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.medium,
    color: colors.textMuted,
  },
  dayBtn: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayBtnToday: {
    borderWidth: 1,
    borderColor: colors.accent,
  },
  dayBtnSelected: {
    backgroundColor: colors.accent,
  },
  dayText: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.regular,
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  dayTextToday: {
    color: colors.accentDark,
    fontWeight: typography.weights.medium,
  },
  dayTextSelected: {
    color: colors.white,
    fontWeight: typography.weights.medium,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.hairline,
  },
  footerBtn: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  todayAction: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.medium,
    color: colors.accent,
  },
  cancelAction: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.regular,
    color: colors.textSecondary,
  },
});
