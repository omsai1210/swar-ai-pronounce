import React from 'react';

// Common mouth shapes as SVG paths
export const MOUTH_SHAPES = {
  Neutral: { path: "M 10 50 Q 50 50 90 50", description: "Neutral, closed mouth" },
  A_AH_AW: { path: "M 10 50 C 30 80, 70 80, 90 50", description: "Open mouth for sounds like /a/, /ɑ/, /ɔ/" },
  E_ER_UH: { path: "M 10 50 C 30 40, 70 40, 90 50", description: "Slightly open, wide mouth for /e/, /ɛ/, /ə/, /ɪ/" },
  O_OO_W: { path: "M 30 50 C 40 70, 60 70, 70 50 C 60 30, 40 30, 30 50", description: "Rounded lips for /o/, /u/, /w/" },
  M_B_P: { path: "M 10 50 L 90 50", description: "Lips together for /m/, /b/, /p/" },
  F_V: { path: "M 10 45 C 30 55, 70 55, 90 45 L 90 50 L 10 50 Z", description: "Upper teeth on lower lip for /f/, /v/" },
  TH_DH: { path: "M 10 45 L 90 45 M 10 55 L 90 55 M 20 45 L 20 55 M 80 45 L 80 55", description: "Tongue between teeth for /θ/, /ð/" },
  L_T_D_N_S_Z: { path: "M 10 40 C 30 30, 70 30, 90 40 L 90 60 L 10 60 Z", description: "Slightly open with teeth visible for /t/, /d/, /n/, /s/, /z/, /l/" },
  SH_CH_J: { path: "M 20 50 C 30 70, 70 70, 80 50 C 70 30, 30 30, 20 50", description: "Lips pushed forward for /ʃ/, /tʃ/, /dʒ/" },
  Y_K_G_NG: { path: "M 10 50 C 30 30, 70 30, 90 50", description: "Back of tongue raised for /j/, /k/, /g/, /ŋ/" },
  R: { path: "M 25 50 C 35 65, 65 65, 75 50 C 65 35, 35 35, 25 50", description: "Lips slightly rounded for /r/" },
};

type VisemeKey = keyof typeof MOUTH_SHAPES;

// Mapping from English phonemes (based on ARPAbet/IPA) to viseme shapes
const ENGLISH_PHONEME_MAP: Record<string, VisemeKey> = {
  // Vowels
  '/ɑ/': 'A_AH_AW', '/æ/': 'A_AH_AW', '/ɔ/': 'A_AH_AW', '/aɪ/': 'A_AH_AW', '/aʊ/': 'A_AH_AW',
  '/eɪ/': 'E_ER_UH', '/ɛ/': 'E_ER_UH', '/i/': 'E_ER_UH', '/ɪ/': 'E_ER_UH', '/ə/': 'E_ER_UH', '/ɜ/': 'E_ER_UH', '/ʌ/': 'E_ER_UH',
  '/oʊ/': 'O_OO_W', '/u/': 'O_OO_W', '/ʊ/': 'O_OO_W', '/ɔɪ/': 'O_OO_W', '/w/': 'O_OO_W',
  // Consonants
  '/p/': 'M_B_P', '/b/': 'M_B_P', '/m/': 'M_B_P',
  '/f/': 'F_V', '/v/': 'F_V',
  '/θ/': 'TH_DH', '/ð/': 'TH_DH',
  '/t/': 'L_T_D_N_S_Z', '/d/': 'L_T_D_N_S_Z', '/s/': 'L_T_D_N_S_Z', '/z/': 'L_T_D_N_S_Z', '/n/': 'L_T_D_N_S_Z', '/l/': 'L_T_D_N_S_Z',
  '/ʃ/': 'SH_CH_J', '/tʃ/': 'SH_CH_J', '/dʒ/': 'SH_CH_J', '/ʒ/': 'SH_CH_J',
  '/k/': 'Y_K_G_NG', '/g/': 'Y_K_G_NG', '/ŋ/': 'Y_K_G_NG', '/j/': 'Y_K_G_NG', '/h/': 'Y_K_G_NG',
  '/ɹ/': 'R', '/r/': 'R',
};

// Mapping from Hindi phonemes (IPA) to viseme shapes
const HINDI_PHONEME_MAP: Record<string, VisemeKey> = {
  // Vowels
  '/ə/': 'A_AH_AW', '/aː/': 'A_AH_AW', '/ɑː/': 'A_AH_AW',
  '/ɪ/': 'E_ER_UH', '/iː/': 'E_ER_UH', '/eː/': 'E_ER_UH', '/ɛ/': 'E_ER_UH',
  '/ʊ/': 'O_OO_W', '/uː/': 'O_OO_W', '/oː/': 'O_OO_W', '/ɔ/': 'O_OO_W',
  // Consonants
  '/p/': 'M_B_P', '/b/': 'M_B_P', '/m/': 'M_B_P', '/pʰ/': 'M_B_P', '/bʱ/': 'M_B_P',
  '/f/': 'F_V', '/ʋ/': 'F_V', '/v/': 'F_V',
  '/t̪/': 'L_T_D_N_S_Z', '/d̪/': 'L_T_D_N_S_Z', '/n̪/': 'L_T_D_N_S_Z', '/t̪ʰ/': 'L_T_D_N_S_Z', '/d̪ʱ/': 'L_T_D_N_S_Z',
  '/s/': 'L_T_D_N_S_Z', '/z/': 'L_T_D_N_S_Z', '/l/': 'L_T_D_N_S_Z',
  '/ʈ/': 'L_T_D_N_S_Z', '/ɖ/': 'L_T_D_N_S_Z', '/ɳ/': 'L_T_D_N_S_Z', '/ʈʰ/': 'L_T_D_N_S_Z', '/ɖʱ/': 'L_T_D_N_S_Z',
  '/ʃ/': 'SH_CH_J', '/tʃ/': 'SH_CH_J', '/dʒ/': 'SH_CH_J', '/tʃʰ/': 'SH_CH_J', '/dʒʱ/': 'SH_CH_J',
  '/k/': 'Y_K_G_NG', '/g/': 'Y_K_G_NG', '/ŋ/': 'Y_K_G_NG', '/j/': 'Y_K_G_NG', '/h/': 'Y_K_G_NG', '/kʰ/': 'Y_K_G_NG', '/gʱ/': 'Y_K_G_NG',
  '/r/': 'R', '/ɽ/': 'R', '/ɽʱ/': 'R',
};

export const getVisemeForPhoneme = (phoneme: string, languageCode: 'en' | 'hi' | string): VisemeKey => {
    const map = languageCode === 'hi' ? HINDI_PHONEME_MAP : ENGLISH_PHONEME_MAP;
    return map[phoneme] || 'Neutral';
};
