import type { SectionStatus } from './completion';

export interface GuidedPrompt {
  id: string;
  sectionKey: SectionStatus['key'];
  sectionLabel: string;
  question: string;
  hint: string;
}

const PROMPTS_BY_SECTION: Record<SectionStatus['key'], Omit<GuidedPrompt, 'id' | 'sectionKey' | 'sectionLabel'>[]> = {
  activities: [
    {
      question: 'Apa satu aktivitas kecil yang paling menyita perhatianmu hari ini?',
      hint: 'Cukup catat 1–2 aktivitas utama agar tidak terasa berat.',
    },
    {
      question: 'Adakah tugas yang sudah dicicil walau belum selesai sepenuhnya?',
      hint: 'Progres kecil tetap layak dicatat.',
    },
  ],
  productivity: [
    {
      question: 'Jika harus menilai fokus hari ini dari 1–10, angka berapa yang paling jujur?',
      hint: 'Tidak perlu sempurna—angka rendah adalah data untuk belajar.',
    },
    {
      question: 'Apa distraksi terbesar yang membuat ritmemu terganggu hari ini?',
      hint: 'Menyadari distraksi membantu mengatur esok lebih baik.',
    },
  ],
  habits: [
    {
      question: 'Adakah satu kebiasaan kecil hari ini yang berhasil kamu jalankan?',
      hint: 'Centang kebiasaan terjadwal yang sudah selesai.',
    },
  ],
  mood: [
    {
      question: 'Bagaimana rasamu secara emosional saat ini — tenang, lelah, atau bersemangat?',
      hint: 'Cukup pilih ikon mood, energi, dan stres dalam 10 detik.',
    },
  ],
  financial: [
    {
      question: 'Apakah ada pengeluaran atau pemasukan hari ini yang perlu dicatat?',
      hint: 'Mencatat segera membuat keuangan jauh lebih rapi.',
    },
  ],
  reflection: [
    {
      question: 'Satu hal sederhana apa yang membuatmu bersyukur hari ini?',
      hint: 'Bisa sesederhana secangkir kopi hangat atau obrolan singkat.',
    },
    {
      question: 'Apa satu pelajaran kecil yang ingin kamu bawa ke esok hari?',
      hint: 'Tuliskan dalam satu kalimat pendek.',
    },
  ],
};

/**
 * FT-14: Predefined contextual guided reflection prompts.
 * Note: This MVP does NOT use an external AI API. Prompts are selected
 * deterministically based on incomplete evaluation sections.
 */
export function getContextualPrompts(sections: SectionStatus[]): GuidedPrompt[] {
  const incomplete = sections.filter((s) => s.enabled && !s.filled);
  if (incomplete.length === 0) {
    return [];
  }
  const daySeed = new Date().getDate();
  return incomplete.slice(0, 3).map((section) => {
    const pool = PROMPTS_BY_SECTION[section.key];
    const picked = pool[daySeed % pool.length];
    return {
      id: `${section.key}-${daySeed % pool.length}`,
      sectionKey: section.key,
      sectionLabel: section.label,
      question: picked.question,
      hint: picked.hint,
    };
  });
}
