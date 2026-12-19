import {
  Apple,
  BookOpen,
  Brain,
  CheckCircle2,
  Coffee,
  Droplets,
  Dumbbell,
  Flame,
  Footprints,
  Heart,
  Moon,
  Sun,
} from 'lucide-react';
import { HabitColor, HabitIconName } from '../../types/tracker';

export function HabitIcon({ name, className = 'w-5 h-5' }: { name: HabitIconName; className?: string }) {
  switch (name) {
    case 'droplets':
      return <Droplets className={className} aria-hidden="true" />;
    case 'book':
      return <BookOpen className={className} aria-hidden="true" />;
    case 'dumbbell':
      return <Dumbbell className={className} aria-hidden="true" />;
    case 'brain':
      return <Brain className={className} aria-hidden="true" />;
    case 'moon':
      return <Moon className={className} aria-hidden="true" />;
    case 'sun':
      return <Sun className={className} aria-hidden="true" />;
    case 'footprints':
      return <Footprints className={className} aria-hidden="true" />;
    case 'heart':
      return <Heart className={className} aria-hidden="true" />;
    case 'coffee':
      return <Coffee className={className} aria-hidden="true" />;
    case 'apple':
      return <Apple className={className} aria-hidden="true" />;
    case 'flame':
      return <Flame className={className} aria-hidden="true" />;
    case 'check':
    default:
      return <CheckCircle2 className={className} aria-hidden="true" />;
  }
}

export const HABIT_COLOR_TOKENS: Record<
  HabitColor,
  {
    label: string;
    hex: string;
    iconBg: string;
    iconText: string;
    solidBg: string;
    solidText: string;
    progressBar: string;
  }
> = {
  rose: {
    label: 'Rose',
    hex: '#F43F5E',
    iconBg: 'bg-rose-100 dark:bg-rose-950/70',
    iconText: 'text-rose-700 dark:text-rose-300',
    solidBg: 'bg-[#E11D48] dark:bg-[#F43F5E]',
    solidText: 'text-white',
    progressBar: 'bg-[#F43F5E]',
  },
  emerald: {
    label: 'Emerald',
    hex: '#10B981',
    iconBg: 'bg-emerald-100 dark:bg-emerald-950/70',
    iconText: 'text-emerald-800 dark:text-emerald-300',
    solidBg: 'bg-[#059669] dark:bg-[#10B981]',
    solidText: 'text-white dark:text-[#052E16]',
    progressBar: 'bg-[#10B981]',
  },
  orange: {
    label: 'Orange',
    hex: '#F97316',
    iconBg: 'bg-orange-100 dark:bg-orange-950/70',
    iconText: 'text-orange-800 dark:text-orange-300',
    solidBg: 'bg-[#EA580C] dark:bg-[#F97316]',
    solidText: 'text-white dark:text-[#1F0B02]',
    progressBar: 'bg-[#F97316]',
  },
  sky: {
    label: 'Sky',
    hex: '#0EA5E9',
    iconBg: 'bg-sky-100 dark:bg-sky-950/70',
    iconText: 'text-sky-800 dark:text-sky-300',
    solidBg: 'bg-[#0284C7] dark:bg-[#38BDF8]',
    solidText: 'text-white dark:text-[#082F49]',
    progressBar: 'bg-[#0EA5E9]',
  },
  violet: {
    label: 'Violet',
    hex: '#8B5CF6',
    iconBg: 'bg-violet-100 dark:bg-violet-950/70',
    iconText: 'text-violet-800 dark:text-violet-300',
    solidBg: 'bg-[#7C3AED] dark:bg-[#8B5CF6]',
    solidText: 'text-white',
    progressBar: 'bg-[#8B5CF6]',
  },
  amber: {
    label: 'Amber',
    hex: '#F59E0B',
    iconBg: 'bg-amber-100 dark:bg-amber-950/70',
    iconText: 'text-amber-800 dark:text-amber-300',
    solidBg: 'bg-[#D97706] dark:bg-[#F59E0B]',
    solidText: 'text-white dark:text-[#1F1202]',
    progressBar: 'bg-[#F59E0B]',
  },
};
