import type { PracticePhrase, Language, MinimalPair } from './types';

export const LANGUAGES_CONFIG: Language[] = [
  {
    code: 'en',
    name: 'English',
    accents: [
      { code: 'en-US', name: 'English (Indian Accent)', ttsGender: 'female' },
    ],
  },
  { 
    code: 'hi', 
    name: 'Hindi', 
    accents: [
      { code: 'hi-IN', name: 'Indian Hindi', ttsGender: 'female' }
    ] 
  },
];

export const FALLBACK_PRACTICE_PHRASES: Record<string, PracticePhrase[]> = {
  'en': [
    { id: 1, text: "Hello, how are you today?", pronunciation: "heh-loh, hau ar yoo tuh-dei?", difficulty: 'easy' },
    { id: 2, text: "The quick brown fox jumps over the lazy dog.", pronunciation: "thuh kwik braun foks jumps oh-ver thuh lay-zee dog.", difficulty: 'easy' },
    { id: 43, text: "What time is it?", pronunciation: "wot taim iz it?", difficulty: 'easy' },
    { id: 44, text: "Where is the nearest train station?", pronunciation: "wair iz thuh neer-est treyn stey-shuhn?", difficulty: 'easy' },
    { id: 3, text: "She sells seashells by the seashore.", pronunciation: "shee selz see-shelz bai thuh see-shor.", difficulty: 'medium' },
    { id: 4, text: "I scream, you scream, we all scream for ice cream.", pronunciation: "ai skreem, yoo skreem, wee awl skreem for ais kreem.", difficulty: 'medium' },
    { id: 45, text: "How much wood would a woodchuck chuck if a woodchuck could chuck wood?", pronunciation: "hau muhch wud wud uh wud-chuhk chuhk if uh wud-chuhk kud chuhk wud?", difficulty: 'medium' },
    { id: 46, text: "The rain in Spain stays mainly in the plain.", pronunciation: "thuh reyn in speyn steyz meyn-lee in thuh pleyn.", difficulty: 'medium' },
    { id: 5, text: "Peter Piper picked a peck of pickled peppers.", pronunciation: "pee-ter pai-per pikt uh pek uv pik-uhld pep-erz.", difficulty: 'hard' },
    { id: 6, text: "World wide web.", pronunciation: "wurld waid web.", difficulty: 'hard' },
    { id: 7, text: "Amidst the mists and coldest frosts, with stoutest wrists and loudest boasts, he thrusts his fists against the posts, and still insists he sees the ghosts.", pronunciation: "uh-midst thuh mists and kohl-dest frosts, with stau-test rists and lau-dest boasts, hee thrusts hiz fists uh-genst thuh posts, and stil in-sists hee seez thuh gohsts.", difficulty: 'hard' },
    { id: 47, text: "Red lorry, yellow lorry.", pronunciation: "red lo-ree, yel-oh lo-ree.", difficulty: 'hard' },
  ],
  'hi': [
    { id: 26, text: "नमस्ते, आप कैसे हैं?", pronunciation: "na-mas-te, aap kai-se hain?", difficulty: 'easy', meaning: "Hello, how are you?" },
    { id: 27, text: "आपका स्वागत है।", pronunciation: "aap-ka swa-gat hai", difficulty: 'easy', meaning: "You are welcome." },
    { id: 66, text: "फिर मिलेंगे।", pronunciation: "phir mi-len-ge", difficulty: 'easy', meaning: "See you again." },
    { id: 67, text: "मुझे यह पसंद है।", pronunciation: "mu-jhe yeh pa-sand hai", difficulty: 'easy', meaning: "I like this." },
    { id: 28, text: "जल्दी का काम शैतान का।", pronunciation: "jal-di ka kaam shai-taan ka", difficulty: 'medium', meaning: "Haste is the work of the devil (Haste makes waste)." },
    { id: 68, text: "आपकी यात्रा मंगलमय हो।", pronunciation: "aap-ki ya-tra man-gal-may ho", difficulty: 'medium', meaning: "Have a good trip." },
    { id: 69, text: "जो गरजते हैं, वो बरसते नहीं।", pronunciation: "jo ga-raj-te hain, vo ba-ras-te na-hin", difficulty: 'medium', meaning: "Those who roar, don't rain (Barking dogs seldom bite)." },
    { id: 70, text: "समझ समझ के समझ को समझो, समझ समझना भी एक समझ है।", pronunciation: "sa-majh sa-majh ke sa-majh ko sa-ma-jho, sa-majh sa-majh-na bhee ek sa-majh hai", difficulty: 'medium', meaning: "Understand understanding by understanding it, understanding understanding is also a form of understanding." },
    { id: 29, text: "कच्चा पापड़, पक्का पापड़।", pronunciation: "kach-cha pa-pad, pak-ka pa-pad", difficulty: 'hard', meaning: "Uncooked papadum, cooked papadum (a tongue-twister)." },
    { id: 71, text: "पके पेड़ पर पका पपीता, पका पेड़ या पका पपीता।", pronunciation: "pa-ke ped par pa-ka pa-pee-ta, pa-ka ped ya pa-ka pa-pee-ta", difficulty: 'hard', meaning: "Ripe papaya on a ripe tree, ripe tree or ripe papaya." },
    { id: 72, text: "ऊँट ऊँचा, ऊँट की पीठ ऊँची, ऊँची पूँछ ऊँट की।", pronunciation: "oont oon-cha, oont ki peeth oon-chi, oon-chi poonchh oont ki", difficulty: 'hard', meaning: "The camel is tall, the camel's back is high, the camel's tail is high." },
    { id: 73, text: "चंदू के चाचा ने चंदू की चाची को चांदनी-चौक में चांदी की चम्मच से चटनी चटाई।", pronunciation: "chan-du ke cha-cha ne chan-du ki cha-chi ko chand-ni chowk mein chan-di ki cham-mach se chat-ni cha-ta-yi", difficulty: 'hard', meaning: "Chandu's uncle fed chutney to Chandu's aunt with a silver spoon in Chandni Chowk." },
  ],
};

export const FALLBACK_MINIMAL_PAIRS: Record<string, MinimalPair[]> = {
  'en': [
    { id: 1, word1: 'ship', pronunciation1: '/ʃɪp/', word2: 'sheep', pronunciation2: '/ʃiːp/', difference: 'The short /ɪ/ vowel in "ship" vs. the long /iː/ vowel in "sheep".' },
    { id: 2, word1: 'bit', pronunciation1: '/bɪt/', word2: 'beat', pronunciation2: '/biːt/', difference: 'The short /ɪ/ vowel in "bit" vs. the long /iː/ vowel in "beat".' },
    { id: 3, word1: 'very', pronunciation1: '/ˈvɛri/', word2: 'berry', pronunciation2: '/ˈbɛri/', difference: 'The /v/ sound (top teeth on bottom lip) vs. the /b/ sound (lips together).' },
    { id: 4, word1: 'fan', pronunciation1: '/fæn/', word2: 'van', pronunciation2: '/væn/', difference: 'The voiceless /f/ sound vs. the voiced /v/ sound.' },
    { id: 5, word1: 'thin', pronunciation1: '/θɪn/', word2: 'sin', pronunciation2: '/sɪn/', difference: 'The /θ/ sound (tongue between teeth) vs. the /s/ sound (tongue behind teeth).' },
  ],
  'hi': [
    { id: 1, word1: 'कम', pronunciation1: '/kəm/', word2: 'काम', pronunciation2: '/kaːm/', difference: 'The short /ə/ vowel vs. the long /aː/ vowel.' },
    { id: 2, word1: 'दिन', pronunciation1: '/d̪ɪn/', word2: 'दीन', pronunciation2: '/d̪iːn/', difference: 'The short /ɪ/ vowel vs. the long /iː/ vowel.' },
    { id: 3, word1: 'चल', pronunciation1: '/tʃəl/', word2: 'चाल', pronunciation2: '/tʃaːl/', difference: 'The short /ə/ vowel vs. the long /aː/ vowel.' },
  ],
};
