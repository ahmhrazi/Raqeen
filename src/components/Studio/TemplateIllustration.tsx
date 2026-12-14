import React from 'react';
import type { TemplateId } from '../../../shared/types.ts';

interface TemplateIllustrationProps {
  templateId: TemplateId;
  className?: string;
}

const BACKGROUNDS: Record<TemplateId, string> = {
  quiz: '#EEEAFE',
  true_or_false: '#ECFDF5',
  gameshow_quiz: '#EEF2FF',
  image_quiz: '#F0FDFA',
  match_up: '#ECFEFF',
  matching_pairs: '#F0F9FF',
  flashcards: '#ECFDF5',
  group_sort: '#FFFBEB',
  rank_order: '#FFF7ED',
  categorize: '#FEF3C7',
  anagram: '#F5F3FF',
  hangman: '#FAF5FF',
  word_search: '#F0FDFA',
  crossword: '#ECFDF5',
  spell_the_word: '#EEEAFE',
  unjumble: '#E0F2FE',
  complete_sentence: '#F0F9FF',
  word_magnets: '#EEF2FF',
  spin_wheel: '#FEF3C7',
  open_the_box: '#FFEDD5',
  flip_tiles: '#CCFBF1',
  maze_chase: '#FEF2F2',
  balloon_pop: '#E0F2FE',
  whack_a_mole: '#DCFCE7',
  airplane: '#DBEAFE',
  labelled_diagram: '#ECFDF5',
  timeline: '#F0FDFA',
  map_challenge: '#ECFEFF',
  equation_builder: '#EEF2FF',
  speaking_cards: '#F5F3FF',
  watch_and_memorize: '#E0F2FE',
};

export const TemplateIllustration: React.FC<TemplateIllustrationProps> = ({
  templateId,
  className = 'h-full w-full',
}) => {
  const bg = BACKGROUNDS[templateId] ?? '#EEEAFE';

  const renderArtwork = () => {
    switch (templateId) {
      case 'quiz':
        return (
          <>
            <rect x="26" y="14" width="128" height="22" rx="6" fill="#FFFFFF" stroke="#BFDBFE" strokeWidth="2" />
            <rect x="42" y="22" width="76" height="6" rx="3" fill="#6657E8" />
            <rect x="26" y="44" width="60" height="18" rx="5" fill="#6657E8" />
            <rect x="94" y="44" width="60" height="18" rx="5" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.5" />
            <rect x="26" y="68" width="60" height="18" rx="5" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.5" />
            <rect x="94" y="68" width="60" height="18" rx="5" fill="#10B981" />
            <circle cx="38" cy="53" r="4" fill="#FFFFFF" />
            <path d="M104 77 l3 3 l6 -6" stroke="#FFFFFF" strokeWidth="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          </>
        );

      case 'true_or_false':
        return (
          <>
            <rect x="20" y="20" width="64" height="60" rx="10" fill="#10B981" />
            <path d="M40 50 l8 8 l16 -18" stroke="#FFFFFF" strokeWidth="5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            <rect x="96" y="20" width="64" height="60" rx="10" fill="#EF4444" />
            <path d="M116 38 l24 24 M140 38 l-24 24" stroke="#FFFFFF" strokeWidth="5" fill="none" strokeLinecap="round" />
          </>
        );

      case 'gameshow_quiz':
        return (
          <>
            <rect x="14" y="10" width="152" height="80" rx="10" fill="#1E1B4B" />
            <polygon points="40,10 65,65 15,65" fill="#FACC15" opacity="0.16" />
            <polygon points="140,10 165,65 115,65" fill="#38BDF8" opacity="0.16" />
            <rect x="34" y="24" width="112" height="24" rx="6" fill="#4338CA" stroke="#FACC15" strokeWidth="2" />
            <text x="90" y="40" textAnchor="middle" fill="#FACC15" fontSize="11" fontWeight="800">50:50 · 2x</text>
            <rect x="34" y="56" width="52" height="18" rx="5" fill="#10B981" />
            <rect x="94" y="56" width="52" height="18" rx="5" fill="#6366F1" />
          </>
        );

      case 'image_quiz':
        return (
          <>
            <rect x="24" y="16" width="76" height="68" rx="8" fill="#FFFFFF" stroke="#99F6E4" strokeWidth="2" />
            <path d="M32 70 l18 -22 l14 14 l12 -16 l16 24 Z" fill="#14B8A6" />
            <circle cx="48" cy="34" r="7" fill="#FBBF24" />
            <circle cx="78" cy="52" r="14" fill="#FFFFFF" stroke="#0F766E" strokeWidth="3.5" opacity="0.9" />
            <line x1="88" y1="62" x2="98" y2="72" stroke="#0F766E" strokeWidth="4" strokeLinecap="round" />
            <rect x="110" y="22" width="46" height="14" rx="4" fill="#0D9488" />
            <rect x="110" y="43" width="46" height="14" rx="4" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.5" />
            <rect x="110" y="64" width="46" height="14" rx="4" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.5" />
          </>
        );

      case 'match_up':
        return (
          <>
            <rect x="20" y="16" width="50" height="18" rx="5" fill="#0EA5E9" />
            <rect x="20" y="41" width="50" height="18" rx="5" fill="#F59E0B" />
            <rect x="20" y="66" width="50" height="18" rx="5" fill="#10B981" />
            <rect x="110" y="16" width="50" height="18" rx="5" fill="#FFFFFF" stroke="#10B981" strokeWidth="2" />
            <rect x="110" y="41" width="50" height="18" rx="5" fill="#FFFFFF" stroke="#0EA5E9" strokeWidth="2" />
            <rect x="110" y="66" width="50" height="18" rx="5" fill="#FFFFFF" stroke="#F59E0B" strokeWidth="2" />
            <path d="M70 25 C90 25, 90 50, 110 50" stroke="#0EA5E9" strokeWidth="2.5" fill="none" strokeDasharray="4 2" />
            <path d="M70 75 C90 75, 90 25, 110 25" stroke="#10B981" strokeWidth="2.5" fill="none" />
          </>
        );

      case 'matching_pairs':
        return (
          <>
            <rect x="24" y="16" width="36" height="30" rx="5" fill="#0284C7" />
            <rect x="72" y="16" width="36" height="30" rx="5" fill="#FFFFFF" stroke="#0284C7" strokeWidth="2.5" />
            <rect x="120" y="16" width="36" height="30" rx="5" fill="#0284C7" />
            <rect x="24" y="54" width="36" height="30" rx="5" fill="#FFFFFF" stroke="#10B981" strokeWidth="2.5" />
            <rect x="72" y="54" width="36" height="30" rx="5" fill="#0284C7" />
            <rect x="120" y="54" width="36" height="30" rx="5" fill="#FFFFFF" stroke="#10B981" strokeWidth="2.5" />
            <circle cx="90" cy="31" r="6" fill="#0284C7" />
            <path d="M36 69 l5 5 l8 -10" stroke="#10B981" strokeWidth="2.5" fill="none" strokeLinecap="round" />
            <path d="M132 69 l5 5 l8 -10" stroke="#10B981" strokeWidth="2.5" fill="none" strokeLinecap="round" />
          </>
        );

      case 'flashcards':
        return (
          <>
            <rect x="44" y="24" width="98" height="60" rx="9" fill="#A7F3D0" transform="rotate(-6 93 54)" />
            <rect x="38" y="18" width="104" height="64" rx="9" fill="#FFFFFF" stroke="#059669" strokeWidth="2.5" />
            <rect x="56" y="34" width="68" height="8" rx="4" fill="#059669" />
            <rect x="66" y="48" width="48" height="5" rx="2.5" fill="#94A3B8" />
            <path d="M128 68 a8 8 0 1 1 6 -3" stroke="#059669" strokeWidth="2.2" fill="none" strokeLinecap="round" />
          </>
        );

      case 'group_sort':
        return (
          <>
            <rect x="20" y="42" width="62" height="44" rx="8" fill="#FFFFFF" stroke="#F59E0B" strokeWidth="2.5" />
            <rect x="20" y="42" width="62" height="14" rx="6" fill="#F59E0B" />
            <rect x="98" y="42" width="62" height="44" rx="8" fill="#FFFFFF" stroke="#6657E8" strokeWidth="2.5" />
            <rect x="98" y="42" width="62" height="14" rx="6" fill="#6657E8" />
            <rect x="62" y="12" width="56" height="20" rx="6" fill="#FBBF24" stroke="#FFFFFF" strokeWidth="2" />
            <rect x="28" y="64" width="22" height="12" rx="3" fill="#FDE68A" />
            <rect x="106" y="64" width="22" height="12" rx="3" fill="#BFDBFE" />
          </>
        );

      case 'rank_order':
        return (
          <>
            <rect x="28" y="14" width="124" height="20" rx="6" fill="#FFFFFF" stroke="#EA580C" strokeWidth="2" />
            <circle cx="42" cy="24" r="6" fill="#EA580C" />
            <rect x="56" y="21" width="60" height="6" rx="3" fill="#FB923C" />
            <rect x="28" y="40" width="124" height="20" rx="6" fill="#FFFFFF" stroke="#FDBA74" strokeWidth="2" />
            <circle cx="42" cy="50" r="6" fill="#F97316" />
            <rect x="56" y="47" width="76" height="6" rx="3" fill="#CBD5E1" />
            <rect x="28" y="66" width="124" height="20" rx="6" fill="#FFFFFF" stroke="#FDBA74" strokeWidth="2" />
            <circle cx="42" cy="76" r="6" fill="#FB923C" />
            <rect x="56" y="73" width="48" height="6" rx="3" fill="#CBD5E1" />
          </>
        );

      case 'categorize':
        return (
          <>
            <rect x="52" y="12" width="76" height="26" rx="8" fill="#FFFFFF" stroke="#B45309" strokeWidth="2.5" />
            <rect x="66" y="22" width="48" height="6" rx="3" fill="#D97706" />
            <rect x="18" y="56" width="44" height="28" rx="6" fill="#F59E0B" />
            <rect x="68" y="56" width="44" height="28" rx="6" fill="#0D9488" />
            <rect x="118" y="56" width="44" height="28" rx="6" fill="#6657E8" />
            <path d="M90 40 v12" stroke="#B45309" strokeWidth="2.5" strokeLinecap="round" />
          </>
        );

      case 'anagram':
      case 'spell_the_word':
        return (
          <>
            <rect x="24" y="22" width="28" height="28" rx="6" fill="#7C3AED" />
            <rect x="58" y="22" width="28" height="28" rx="6" fill="#A855F7" />
            <rect x="92" y="22" width="28" height="28" rx="6" fill="#6366F1" />
            <rect x="126" y="22" width="28" height="28" rx="6" fill="#EC4899" />
            <text x="38" y="41" textAnchor="middle" fill="#FFFFFF" fontSize="14" fontWeight="800">أ</text>
            <text x="72" y="41" textAnchor="middle" fill="#FFFFFF" fontSize="14" fontWeight="800">ب</text>
            <text x="106" y="41" textAnchor="middle" fill="#FFFFFF" fontSize="14" fontWeight="800">ج</text>
            <text x="140" y="41" textAnchor="middle" fill="#FFFFFF" fontSize="14" fontWeight="800">د</text>
            <rect x="34" y="64" width="24" height="16" rx="4" fill="#FFFFFF" stroke="#7C3AED" strokeDasharray="3 2" strokeWidth="2" />
            <rect x="64" y="64" width="24" height="16" rx="4" fill="#FFFFFF" stroke="#7C3AED" strokeDasharray="3 2" strokeWidth="2" />
            <rect x="94" y="64" width="24" height="16" rx="4" fill="#FFFFFF" stroke="#7C3AED" strokeDasharray="3 2" strokeWidth="2" />
            <rect x="124" y="64" width="24" height="16" rx="4" fill="#FFFFFF" stroke="#7C3AED" strokeDasharray="3 2" strokeWidth="2" />
          </>
        );

      case 'hangman':
        return (
          <>
            <path d="M36 82 h44 M50 82 V18 h46 v14" stroke="#4C1D95" strokeWidth="4" fill="none" strokeLinecap="round" />
            <circle cx="96" cy="40" r="9" fill="#C4B5FD" stroke="#6D28D9" strokeWidth="2.5" />
            <line x1="96" y1="49" x2="96" y2="68" stroke="#6D28D9" strokeWidth="3" strokeLinecap="round" />
            <rect x="112" y="66" width="12" height="4" rx="2" fill="#6D28D9" />
            <rect x="128" y="66" width="12" height="4" rx="2" fill="#6D28D9" />
            <rect x="144" y="66" width="12" height="4" rx="2" fill="#6D28D9" />
          </>
        );

      case 'word_search':
        return (
          <>
            <rect x="38" y="12" width="104" height="76" rx="8" fill="#FFFFFF" stroke="#99F6E4" strokeWidth="2" />
            <rect x="48" y="24" width="84" height="14" rx="7" fill="#0D9488" opacity="0.22" />
            <rect x="48" y="42" width="16" height="36" rx="7" fill="#F59E0B" opacity="0.28" />
            <circle cx="56" cy="31" r="3" fill="#0D9488" />
            <circle cx="76" cy="31" r="3" fill="#0D9488" />
            <circle cx="96" cy="31" r="3" fill="#0D9488" />
            <circle cx="116" cy="31" r="3" fill="#0D9488" />
            <circle cx="76" cy="52" r="3" fill="#CBD5E1" />
            <circle cx="96" cy="52" r="3" fill="#CBD5E1" />
            <circle cx="116" cy="52" r="3" fill="#CBD5E1" />
            <circle cx="76" cy="70" r="3" fill="#CBD5E1" />
            <circle cx="96" cy="70" r="3" fill="#CBD5E1" />
          </>
        );

      case 'crossword':
        return (
          <>
            <rect x="42" y="14" width="22" height="22" rx="3" fill="#FFFFFF" stroke="#0F766E" strokeWidth="2" />
            <rect x="64" y="14" width="22" height="22" rx="3" fill="#0F766E" />
            <rect x="86" y="14" width="22" height="22" rx="3" fill="#FFFFFF" stroke="#0F766E" strokeWidth="2" />
            <rect x="108" y="14" width="22" height="22" rx="3" fill="#FFFFFF" stroke="#0F766E" strokeWidth="2" />
            <rect x="42" y="36" width="22" height="22" rx="3" fill="#FFFFFF" stroke="#0F766E" strokeWidth="2" />
            <rect x="64" y="36" width="22" height="22" rx="3" fill="#FFFFFF" stroke="#0F766E" strokeWidth="2" />
            <rect x="86" y="36" width="22" height="22" rx="3" fill="#FFFFFF" stroke="#0F766E" strokeWidth="2" />
            <rect x="108" y="36" width="22" height="22" rx="3" fill="#0F766E" />
            <rect x="86" y="58" width="22" height="22" rx="3" fill="#FFFFFF" stroke="#0F766E" strokeWidth="2" />
          </>
        );

      case 'unjumble':
      case 'complete_sentence':
      case 'word_magnets':
        return (
          <>
            <rect x="22" y="24" width="136" height="20" rx="6" fill="#FFFFFF" stroke="#BAE6FD" strokeWidth="2" />
            <rect x="30" y="31" width="38" height="6" rx="3" fill="#0284C7" />
            <rect x="74" y="28" width="36" height="12" rx="4" fill="#FEF08A" stroke="#CA8A04" strokeWidth="1.5" />
            <rect x="116" y="31" width="32" height="6" rx="3" fill="#0284C7" />
            <rect x="28" y="58" width="38" height="18" rx="5" fill="#6657E8" />
            <rect x="72" y="58" width="38" height="18" rx="5" fill="#0D9488" />
            <rect x="116" y="58" width="38" height="18" rx="5" fill="#6366F1" />
          </>
        );

      case 'spin_wheel':
        return (
          <>
            <circle cx="90" cy="52" r="36" fill="#FFFFFF" stroke="#92400E" strokeWidth="3" />
            <path d="M90 52 L90 18 A34 34 0 0 1 124 52 Z" fill="#EF4444" />
            <path d="M90 52 L124 52 A34 34 0 0 1 90 86 Z" fill="#6657E8" />
            <path d="M90 52 L90 86 A34 34 0 0 1 56 52 Z" fill="#10B981" />
            <path d="M90 52 L56 52 A34 34 0 0 1 90 18 Z" fill="#F59E0B" />
            <circle cx="90" cy="52" r="7" fill="#FFFFFF" stroke="#1E293B" strokeWidth="2.5" />
            <polygon points="90,22 83,8 97,8" fill="#F59E0B" stroke="#FFFFFF" strokeWidth="1.5" />
          </>
        );

      case 'open_the_box':
        return (
          <>
            <rect x="22" y="24" width="40" height="52" rx="7" fill="#F59E0B" stroke="#B45309" strokeWidth="2" />
            <rect x="70" y="24" width="40" height="52" rx="7" fill="#EA580C" stroke="#9A3412" strokeWidth="2" />
            <rect x="118" y="24" width="40" height="52" rx="7" fill="#10B981" stroke="#047857" strokeWidth="2" />
            <text x="42" y="56" textAnchor="middle" fill="#FFFFFF" fontSize="16" fontWeight="800">1</text>
            <text x="90" y="56" textAnchor="middle" fill="#FFFFFF" fontSize="16" fontWeight="800">2</text>
            <text x="138" y="56" textAnchor="middle" fill="#FFFFFF" fontSize="16" fontWeight="800">3</text>
          </>
        );

      case 'flip_tiles':
        return (
          <>
            <rect x="26" y="18" width="38" height="28" rx="5" fill="#0D9488" />
            <rect x="71" y="18" width="38" height="28" rx="5" fill="#6657E8" />
            <rect x="116" y="18" width="38" height="28" rx="5" fill="#FFFFFF" stroke="#0D9488" strokeWidth="2" />
            <rect x="26" y="52" width="38" height="28" rx="5" fill="#FFFFFF" stroke="#6657E8" strokeWidth="2" />
            <rect x="71" y="52" width="38" height="28" rx="5" fill="#F59E0B" />
            <rect x="116" y="52" width="38" height="28" rx="5" fill="#0D9488" />
            <text x="45" y="37" textAnchor="middle" fill="#FFFFFF" fontSize="12" fontWeight="800">1</text>
            <text x="90" y="37" textAnchor="middle" fill="#FFFFFF" fontSize="12" fontWeight="800">2</text>
            <text x="90" y="71" textAnchor="middle" fill="#FFFFFF" fontSize="12" fontWeight="800">5</text>
          </>
        );

      case 'maze_chase':
        return (
          <>
            <rect x="24" y="14" width="132" height="72" rx="8" fill="#1E293B" />
            <path d="M40 30 h60 v22 h-36 M120 26 v44 h-50" stroke="#38BDF8" strokeWidth="5" fill="none" strokeLinecap="round" />
            <circle cx="48" cy="64" r="8" fill="#10B981" stroke="#FFFFFF" strokeWidth="2" />
            <circle cx="132" cy="34" r="8" fill="#EF4444" stroke="#FFFFFF" strokeWidth="2" />
          </>
        );

      case 'balloon_pop':
        return (
          <>
            <ellipse cx="46" cy="40" rx="18" ry="22" fill="#EF4444" />
            <ellipse cx="90" cy="34" rx="20" ry="24" fill="#6657E8" />
            <ellipse cx="134" cy="44" rx="18" ry="22" fill="#F59E0B" />
            <path d="M46 62 q-3 14 2 24 M90 58 q3 15 -2 28 M134 66 q-2 12 3 22" stroke="#64748B" strokeWidth="2" fill="none" />
            <ellipse cx="39" cy="32" rx="4" ry="7" fill="#FFFFFF" opacity="0.4" />
            <ellipse cx="83" cy="26" rx="4" ry="8" fill="#FFFFFF" opacity="0.4" />
            <ellipse cx="127" cy="36" rx="4" ry="7" fill="#FFFFFF" opacity="0.4" />
          </>
        );

      case 'whack_a_mole':
        return (
          <>
            <ellipse cx="45" cy="70" rx="22" ry="9" fill="#15803D" />
            <ellipse cx="90" cy="70" rx="22" ry="9" fill="#15803D" />
            <ellipse cx="135" cy="70" rx="22" ry="9" fill="#15803D" />
            <path d="M74 68 v-20 a16 16 0 0 1 32 0 v20 Z" fill="#B45309" />
            <circle cx="84" cy="46" r="2.5" fill="#FFFFFF" />
            <circle cx="96" cy="46" r="2.5" fill="#FFFFFF" />
            <rect x="76" y="18" width="28" height="12" rx="4" fill="#FACC15" />
          </>
        );

      case 'airplane':
        return (
          <>
            <ellipse cx="130" cy="28" rx="22" ry="11" fill="#FFFFFF" />
            <ellipse cx="132" cy="66" rx="24" ry="12" fill="#FFFFFF" />
            <path d="M30 48 h36 l10 -12 h12 l-6 12 h14 l6 -6 h6 l-4 12 l4 12 h-6 l-6 -6 h-14 l6 12 h-12 l-10 -12 h-36 Z" fill="#EF4444" />
            <circle cx="62" cy="48" r="5" fill="#FEF08A" />
          </>
        );

      case 'labelled_diagram':
      case 'map_challenge':
        return (
          <>
            <rect x="26" y="16" width="128" height="68" rx="8" fill="#FFFFFF" stroke="#99F6E4" strokeWidth="2" />
            <path d="M36 68 Q75 26 112 52 T146 34" stroke="#0D9488" strokeWidth="3" fill="none" />
            <circle cx="58" cy="44" r="8" fill="#EF4444" stroke="#FFFFFF" strokeWidth="2" />
            <circle cx="118" cy="48" r="8" fill="#6657E8" stroke="#FFFFFF" strokeWidth="2" />
            <text x="58" y="47" textAnchor="middle" fill="#FFFFFF" fontSize="9" fontWeight="800">1</text>
            <text x="118" y="51" textAnchor="middle" fill="#FFFFFF" fontSize="9" fontWeight="800">2</text>
          </>
        );

      case 'timeline':
        return (
          <>
            <line x1="22" y1="52" x2="158" y2="52" stroke="#0F766E" strokeWidth="3.5" strokeLinecap="round" />
            <circle cx="44" cy="52" r="7" fill="#0F766E" stroke="#FFFFFF" strokeWidth="2" />
            <circle cx="90" cy="52" r="7" fill="#F59E0B" stroke="#FFFFFF" strokeWidth="2" />
            <circle cx="136" cy="52" r="7" fill="#6657E8" stroke="#FFFFFF" strokeWidth="2" />
            <rect x="28" y="22" width="32" height="16" rx="4" fill="#FFFFFF" stroke="#0F766E" strokeWidth="1.5" />
            <rect x="74" y="66" width="32" height="16" rx="4" fill="#FFFFFF" stroke="#F59E0B" strokeWidth="1.5" />
            <rect x="120" y="22" width="32" height="16" rx="4" fill="#FFFFFF" stroke="#6657E8" strokeWidth="1.5" />
          </>
        );

      case 'equation_builder':
        return (
          <>
            <rect x="22" y="34" width="28" height="32" rx="6" fill="#4F46E5" />
            <rect x="56" y="34" width="24" height="32" rx="6" fill="#FFFFFF" stroke="#4F46E5" strokeWidth="2" />
            <rect x="86" y="34" width="28" height="32" rx="6" fill="#4F46E5" />
            <rect x="120" y="34" width="38" height="32" rx="6" fill="#10B981" />
            <text x="36" y="55" textAnchor="middle" fill="#FFFFFF" fontSize="15" fontWeight="800">3</text>
            <text x="68" y="55" textAnchor="middle" fill="#4F46E5" fontSize="15" fontWeight="800">+</text>
            <text x="100" y="55" textAnchor="middle" fill="#FFFFFF" fontSize="15" fontWeight="800">4</text>
            <text x="139" y="55" textAnchor="middle" fill="#FFFFFF" fontSize="14" fontWeight="800" direction="ltr" unicodeBidi="bidi-override">= 7</text>
          </>
        );

      case 'speaking_cards':
        return (
          <>
            <rect x="34" y="18" width="112" height="64" rx="10" fill="#FFFFFF" stroke="#8B5CF6" strokeWidth="2.5" />
            <rect x="52" y="34" width="6" height="32" rx="3" fill="#7C3AED" />
            <rect x="64" y="26" width="6" height="48" rx="3" fill="#8B5CF6" />
            <rect x="76" y="38" width="6" height="24" rx="3" fill="#A78BFA" />
            <rect x="88" y="28" width="6" height="44" rx="3" fill="#7C3AED" />
            <rect x="100" y="36" width="6" height="28" rx="3" fill="#8B5CF6" />
            <circle cx="124" cy="50" r="10" fill="#7C3AED" />
          </>
        );

      case 'watch_and_memorize':
        return (
          <>
            <path d="M40 34 Q90 8 140 34 Q90 60 40 34 Z" fill="#FFFFFF" stroke="#0891B2" strokeWidth="2.5" />
            <circle cx="90" cy="34" r="10" fill="#0891B2" />
            <circle cx="93" cy="31" r="3" fill="#FFFFFF" />
            <rect x="36" y="64" width="28" height="20" rx="4" fill="#0891B2" />
            <rect x="76" y="64" width="28" height="20" rx="4" fill="#0284C7" />
            <rect x="116" y="64" width="28" height="20" rx="4" fill="#10B981" />
          </>
        );
    }
  };

  return (
    <svg
      direction="ltr"
      viewBox="0 0 180 100"
      aria-hidden="true"
      className={className}
      preserveAspectRatio="xMidYMid slice"
    >
      <rect width="180" height="100" fill={bg} />
      {renderArtwork()}
    </svg>
  );
};
