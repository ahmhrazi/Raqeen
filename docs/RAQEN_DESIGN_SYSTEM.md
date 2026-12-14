# RAQEN — Brand & UI Design System
## Official Implementation Specification — Version 1.0

### 1. Brand Identity
- **Brand name**: RAQEN
- **Arabic name**: راقين
- **Brand personality**: Playful Intelligence (ذكاء مرح وتفاعلي)
- **Brand positioning**: A premium, interactive learning and content creation platform for all ages.
- **Primary tagline**: ارتقِ بالتعلّم، وأطلق الإبداع.
- **English supporting phrase**: RISE · LEARN · CREATE

The brand communicates:
- Educational excellence and growth.
- Creativity and discovery.
- Interactive learning.
- Accessibility and simplicity.
- Professionalism without a rigid institutional appearance.

---

### 2. Color Tokens
| Token | Hex / Value | Role |
| :--- | :--- | :--- |
| **Primary** | `#6657E8` | Brand signature vibrant purple-indigo |
| **Primary Hover** | `#5748D6` | Hover state for interactive primary controls |
| **Primary Soft** | `#EEEAFE` | Soft tint for selected states, tabs, subtle highlights |
| **Navy** | `#222B52` | Primary dark neutral, main typography, headers |
| **Mint** | `#23B99A` | Fresh secondary accent, success, correct states |
| **Amber** | `#FFB84D` | Warm accent, streaks, tips, highlights |
| **Coral** | `#FF7185` | Playful accent, alerts, creative tags |
| **Background** | `#F4F5FA` | Airy modern page canvas |
| **Surface** | `#FFFFFF` | Cards, sheets, dialog surfaces |
| **Text Primary** | `#222B52` | High contrast readable content |
| **Text Secondary**| `#69718B` | Subtext, timestamps, metadata |
| **Border** | `#E6E8F0` | Subtle clean structural dividers |
| **Success** | `#209B76` | Verified / correct states |
| **Warning** | `#D99120` | Cautionary indicators |
| **Danger** | `#D95365` | Errors, deletion, wrong answer states |

*Rule*: All color tokens must be defined centrally (CSS variables / Tailwind tokens). No scattered raw hex codes.

---

### 3. Typography
- **Arabic Primary Font**: `Alexandria`
  - Body: `Alexandria Regular (400)`
  - Headings: `Alexandria Bold (700)`
  - Buttons & Badges: `Alexandria Medium (500) / SemiBold (600)`
- **Latin / English Secondary Font**: `Inter`
- **Typographic Scale**:
  - Display: 36–48px
  - H1: 30–36px
  - H2: 24–28px
  - H3: 20–22px
  - Body: 14–16px
  - Small labels & captions: 12–13px
- Comfortable line heights for Arabic typography (1.5 – 1.7) and WCAG AA contrast.

---

### 4. Layout & Spacing
- **Base Grid**: 4px base (8px, 12px, 16px, 20px, 24px, 32px, 48px, 64px).
- **RTL-First Architecture**: Right-to-left layout by default (`dir="rtl"`, `lang="ar"`), with inverted navigation flow, sidebars, icon mirroring where semantic, tables, forms, and sheets.
- **Card Radii**: 12px – 18px (`rounded-xl` to `rounded-2xl`).
- **Modal / Dialog Radii**: 20px – 24px (`rounded-3xl`).
- **Shadows**: Subtle ambient elevation (`0 2px 8px rgba(34, 43, 82, 0.05)`, `0 8px 24px rgba(34, 43, 82, 0.08)`).
- **Container Math**: Outer padding $\ge$ inner gap, desktop 1440px target with fluid responsive breakpoints.

---

### 5. Reusable Component Suite
Standardized component tokens:
1. `Button` & `IconButton` (Primary, Secondary, Outline, Ghost, Danger)
2. `Input`, `Textarea`, `Select`, `Checkbox`, `RadioGroup`
3. `Badge` (Clean unboxed and subtle pill-free variants)
4. `Card`, `StatCard`, `ActivityCard`, `ClassroomCard`
5. `Modal`, `Drawer`, `DropdownMenu`, `Tooltip`
6. `Tabs` (Segmented interactive controls)
7. `ProgressBar`, `Toast`, `EmptyState`, `LoadingSkeleton`
8. `StudentAvatar`, `DataTable`, `PageHeader`, `Sidebar`, `TopNavigation`

---

### 6. Application Shell & Experience Modes
1. **Teacher / Creator Dashboard**:
   - Clean right-side collapsible sidebar in Arabic RTL (`راقين`).
   - Top Header with context title, global search, notifications, language & dark toggle, profile menu.
   - Metrics, recent activities, quick assign, classroom overview.
2. **Student Experience**:
   - Distraction-free, accessible touch targets ($\ge 44\text{px}$).
   - Visible level, streak, score, and celebratory feedback without administrative clutter.
3. **Activity Studio**:
   - Wordwall-speed, single-sheet paper workflow.
   - Live preview, autosave state, undo/redo, responsive side-by-side or stacked layout.
   - 31 working template illustrations & instant format switcher.

---

### 7. RAQEN Mascot System
- **Character**: "راقين" (An intelligent, friendly, vibrant companion symbol of discovery and educational elevation).
- **Key Poses**:
  - Primary / Hero Pose
  - Welcome / Greeting Pose
  - Thinking / Problem-solving Pose
  - Celebrating / Victory Pose
  - Learning / Reading Pose
  - Empty-state / Guiding Pose
  - Micro-silhouette brand icon

---

### 8. Motion & Interaction
- Transitions: 150ms – 250ms with `cubic-bezier(0.16, 1, 0.3, 1)`.
- Accessible: Full support for `prefers-reduced-motion`.
- Purposeful feedback on click, hover, correct, incorrect, and streak achievements.

---

### 9. Technical Integrity
- Existing stack: React 19 + Vite 8 + TypeScript + Tailwind CSS.
- Preserves all 31 templates, scoring engines, Firebase Firestore sync, AI assistant integration, and offline persistence.
