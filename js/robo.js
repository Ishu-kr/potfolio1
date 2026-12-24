/* robo.js: the chatbot.
   It runs entirely in the page: no server, no API key, no cost.
   To change what Robo knows, edit PROJECTS, JOBS, SKILLS and NOTES below. */
(function () {
  'use strict';

  const EMAIL = 'iamishusaini@gmail.com';

  /* ---------- what Robo knows (all from the resume and the public repos) ---------- */

  const PROJECTS = {
    robo: {
      name: 'ROBO', go: '#robo', names: ['robo', 'voice assistant', 'personal assistant', 'desktop assistant', 'ai assistant', 'jarvis'],
      what: 'ROBO is a desktop voice assistant that controls a PC in English, Hindi and Hinglish using 40+ tools. It wakes up offline on “hey robo”. Several agents share the work, with Gemini in front and a local Ollama model as the backup.',
      hi: 'ROBO ek desktop voice assistant hai jo PC ko English, Hindi aur Hinglish mein control karta hai, 40+ tools ke saath. “Hey robo” wake word offline chalta hai. Gemini main hai, aur local Ollama model backup.',
      tech: 'Electron, Node.js, JavaScript, Three.js, Gemini API, Ollama, Vosk and Kokoro TTS',
    },
    gta: {
      name: 'GTA PIET', go: '#gta-piet', names: ['gta', 'gta piet', 'campus game', 'unity game', 'open world', 'game'],
      what: 'GTA PIET is a third-person open-world game of Ishu’s college campus, made in Unity. It has NPC students, a day/night cycle, drivable cars and buses, 5 playable sports, a fight system, mini-games and touch controls.',
      hi: 'GTA PIET ek open-world game hai jo Ishu ke college campus par bana hai, Unity mein. Isme cars aur buses chala sakte ho, 5 sports, fight system, mini-games aur day/night cycle hai.',
      tech: 'Unity 6, C#, Universal Render Pipeline, Input System, Python and an Android APK build',
    },
    gesture: {
      name: 'Gesture to Voice', go: '#gesture-to-voice', names: ['gesture', 'gesture to voice', 'sign language', 'signbridge', 'translating the unspoken', 'deaf', 'mute', 'isl'],
      what: 'Gesture to Voice helps speech-impaired and hearing people talk to each other. Both join the same room with a code. The camera turns hand signs into text and voice, and the hearing person’s speech appears as text in real time. The live app covers 50+ gestures and 10 languages.',
      hi: 'Gesture to Voice se speech-impaired aur hearing log aapas mein baat kar sakte hain. Dono ek code se same room join karte hain. Camera haath ke signs ko text aur voice mein badalta hai, aur dusre ki awaaz text ban jaati hai.',
      tech: 'MediaPipe, Firebase, Web Speech API and JavaScript', live: 'https://signbridge-tawny.vercel.app/', code: 'https://github.com/Ishu-kr/signbridge',
    },
    swastik: {
      name: 'Swastik Care', go: '#swastik-care', names: ['swastik', 'swastik care', 'swastikcare', 'clinic', 'healthcare', 'hospital website', 'medical website'],
      what: 'Swastik Care is a responsive website for a healthcare clinic. The layout is simple and mobile-friendly, so visitors find what they need quickly.',
      hi: 'Swastik Care ek healthcare clinic ki responsive website hai. Layout simple aur mobile-friendly hai.',
      tech: 'HTML, CSS and JavaScript', live: 'https://swastikcare-three.vercel.app/', code: 'https://github.com/Ishu-kr/swastikcare',
    },
    keys: {
      name: 'Air Keyboard', go: '#air-keyboard', names: ['air keyboard', 'virtual keyboard', 'keyboard', 'air typing', 'type in the air'],
      what: 'Air Keyboard is a virtual keyboard that lets you type in the air with real-time hand tracking. A finger pinch works as the key press, so no physical keyboard is needed.',
      hi: 'Air Keyboard ek virtual keyboard hai jisme hawa mein type karte hain, real-time hand tracking se. Finger pinch hi key press hai.',
      tech: 'Python, OpenCV, MediaPipe and NumPy', code: 'https://github.com/Ishu-kr/air-keyboard',
    },
    interview: {
      name: 'Interview Platform', go: '#interview-platform', names: ['interview platform', 'interview', 'interviewer', 'ai interviewer', 'mock interview'],
      what: 'Interview Platform is an AI interviewer. It asks follow-up questions by voice, scores the answers, detects facial expressions live, and ends with a scorecard of strengths and areas to improve.',
      hi: 'Interview Platform ek AI interviewer hai. Ye voice mein follow-up questions poochta hai, answers ko score karta hai, facial expressions detect karta hai aur end mein scorecard deta hai.',
      tech: 'React, JavaScript, Claude API, face-api.js and Web Speech API',
    },
  };

  const JOBS = {
    piet: { name: 'PIET', names: ['piet', 'sde', 'sde intern', 'panipat institute'], what: 'Ishu has been an SDE intern at Panipat Institute of Engineering and Technology (PIET) since June 2026. The work: AI-powered web apps for academic and research projects, ML and generative AI features with Python, Flask and REST APIs, responsive front ends, testing, deployment and documentation.' },
    linkedout: { name: 'LinkedOut', names: ['linkedout', 'linked out'], what: 'Ishu was an AI/ML engineer at LinkedOut from September 2025 to February 2026. The work: data from 300+ user profiles for a recommendation engine, analysis of 50,000+ records with Python and SQL, regression and classification models built and deployed, and better accuracy through hyperparameter tuning.' },
    riyalverse: { name: 'RiyalVerse', names: ['riyalverse', 'riyal verse', 'riyal'], what: 'Ishu was an AI developer at RiyalVerse Technology Pvt. Ltd. in July and August 2025. The work: data from 200+ academic books for a custom LLM question answering model, AI apps with ML, NLP and computer vision, 50+ students mentored, and automation scripts that made data management 30% more efficient.' },
  };

  // Skill, other spellings, where it was used
  const SKILLS = [
    ['Python', ['python', 'py'], 'Air Keyboard, GTA PIET, and the PIET and LinkedOut jobs'], ['C++', ['c++', 'cpp']], ['C#', ['c#', 'csharp', 'c sharp'], 'GTA PIET'],
    ['SQL', ['sql'], 'the LinkedOut job'], ['JavaScript', ['javascript', 'js'], 'ROBO, Gesture to Voice, Swastik Care and Interview Platform'], ['HTML', ['html'], 'Swastik Care'], ['CSS', ['css'], 'Swastik Care'],
    ['OpenCV', ['opencv', 'open cv'], 'Air Keyboard'], ['MediaPipe', ['mediapipe', 'media pipe'], 'Gesture to Voice and Air Keyboard'], ['Pandas', ['pandas']], ['NumPy', ['numpy'], 'Air Keyboard'], ['Matplotlib', ['matplotlib']],
    ['Scikit-learn', ['scikit learn', 'sklearn', 'scikit']], ['TensorFlow', ['tensorflow', 'tensor flow']], ['Keras', ['keras']], ['PyTorch', ['pytorch', 'torch']], ['LangGraph', ['langgraph', 'lang graph'], 'multi-agent systems'], ['AutoGen', ['autogen', 'auto gen'], 'multi-agent systems'],
    ['Flask', ['flask'], 'the PIET internship'], ['React', ['react', 'reactjs'], 'Interview Platform'], ['Node.js', ['node', 'nodejs', 'node js'], 'ROBO'], ['Firebase', ['firebase'], 'Gesture to Voice'], ['Electron', ['electron'], 'ROBO'], ['Three.js', ['three js', 'threejs'], 'ROBO'],
    ['Gemini API', ['gemini'], 'ROBO'], ['Ollama', ['ollama'], 'ROBO'], ['Claude API', ['claude'], 'Interview Platform'], ['Unity', ['unity'], 'GTA PIET'], ['Git', ['git'], 'the PIET internship'], ['Jupyter Notebook', ['jupyter']], ['VS Code', ['vs code', 'vscode']], ['REST APIs', ['rest api', 'rest apis', 'rest'], 'the PIET internship'],
  ];
  const NOT_LISTED = ['java', 'typescript', 'rust', 'golang', 'php', 'ruby', 'kotlin', 'swift', 'scala', 'matlab', 'angular', 'vue', 'svelte', 'nextjs', 'next js', 'django', 'fastapi', 'spring', 'laravel', 'mongodb', 'mysql', 'postgresql', 'postgres', 'redis', 'docker', 'kubernetes', 'aws', 'azure', 'gcp', 'google cloud', 'terraform', 'tableau', 'power bi', 'excel', 'hadoop', 'spark', 'kafka', 'langchain', 'llamaindex', 'hugging face', 'huggingface', 'flutter', 'android studio', 'figma', 'photoshop', 'wordpress', 'blockchain', 'solidity', 'crewai', 'airflow', 'mlflow', 'selenium', 'jenkins', 'linux', 'graphql'];

  // Everything else: example questions, an answer, an optional Hinglish answer, follow-up buttons
  const NOTES = [
    { id: 'hello', q: ['hi', 'hello', 'hey', 'hey robo', 'hello robo', 'namaste', 'good morning', 'good evening', 'how are you', 'whats up'], a: 'Hi, I’m Robo, a small web cousin of Ishu’s desktop assistant. Ask me about Ishu’s projects, skills or jobs, or tell me what to do on this page.', h: 'Namaste! Main Robo, Ishu ke desktop assistant ka chhota web version. Projects, skills ya experience ke baare mein pooch lo.', chips: ['Show the projects', 'Experience batao', 'Open the resume'] },
    { id: 'who', q: ['who is ishu', 'tell me about ishu', 'about ishu kumar', 'introduce ishu', 'ishu background', 'profile summary', 'what does ishu do', 'tell me about yourself', 'ishu introduction', 'ishu ke baare mein batao'], a: 'Ishu Kumar is an AI/ML engineer from Jind, Haryana, with a B.Tech in Computer Science (AI and Data Science) from PIET, Panipat. After roles at RiyalVerse and LinkedOut, Ishu is now an SDE intern at PIET. Most of the projects teach computers to read hands, voices and faces.', h: 'Ishu Kumar Jind, Haryana se AI/ML engineer hai. PIET Panipat se B.Tech CSE (AI aur Data Science) kiya hai, aur abhi PIET mein SDE intern hai. Zyadatar projects computer ko haath, awaaz aur chehra samjhana sikhate hain.', chips: ['Show the projects', 'Work experience', 'Contact'] },
    { id: 'projects', q: ['projects', 'show projects', 'list all projects', 'what projects has ishu built', 'what has ishu made', 'portfolio work', 'things ishu built', 'tell me about the projects', 'show me your work', 'ishu ka kaam dikhao'], a: 'Six main projects:\n• ROBO, a voice assistant that runs a PC\n• GTA PIET, an open-world campus game\n• Gesture to Voice, hand signs to speech\n• Swastik Care, a clinic website\n• Air Keyboard, typing in the air\n• Interview Platform, an AI interviewer\nAsk me about any of them.', h: 'Ishu ke 6 main projects:\n• ROBO, PC chalane wala voice assistant\n• GTA PIET, campus ka open-world game\n• Gesture to Voice, signs se awaaz\n• Swastik Care, clinic ki website\n• Air Keyboard, hawa mein typing\n• Interview Platform, AI interviewer\nKisi ke baare mein bhi pooch lo.', chips: ['ROBO', 'Gesture to Voice', 'Which ones are live?'], go: '#work' },
    { id: 'best', q: ['best project', 'favourite project', 'most impressive project', 'top project', 'which project should i see first', 'main project', 'strongest project', 'biggest project'], a: 'Start with ROBO, the first project on Ishu’s resume: a multi-agent voice assistant with 40+ tools that works in English, Hindi and Hinglish. If you want something to try right now, open Gesture to Voice, which is live.', h: 'Pehle ROBO dekho, resume par sabse upar wahi hai: 40+ tools wala multi-agent voice assistant. Abhi try karna ho to Gesture to Voice live hai.', chips: ['Show me ROBO', 'Show me Gesture to Voice'] },
    { id: 'live', q: ['which projects are live', 'which ones are live', 'live demo', 'live links', 'can i try any project', 'working demo', 'deployed projects', 'project links', 'source code', 'github repo of projects', 'which projects have code'], a: 'Two are live: Gesture to Voice (signbridge-tawny.vercel.app) and Swastik Care (swastikcare-three.vercel.app). The code for those two and for Air Keyboard is on GitHub. ROBO, GTA PIET and Interview Platform have no public link yet, so ask Ishu by email for a demo.', h: 'Do projects live hain: Gesture to Voice aur Swastik Care. In dono ka aur Air Keyboard ka code GitHub par hai. ROBO, GTA PIET aur Interview Platform ka public link abhi nahi hai, demo ke liye email karo.', chips: ['Open Gesture to Voice', 'Open Swastik Care', 'Copy the email'] },
    { id: 'jobs', q: ['work experience', 'experience', 'job history', 'where has ishu worked', 'companies ishu worked at', 'previous jobs', 'internships', 'career', 'employment', 'all jobs', 'earlier jobs', 'past jobs', 'what jobs has ishu had', 'is ishu a fresher', 'how much experience', 'years of experience', 'roles'], a: 'Three roles since July 2025:\n• SDE Intern, PIET (June 2026 to present)\n• AI/ML Engineer, LinkedOut (September 2025 to February 2026)\n• AI Developer, RiyalVerse Technology (July to August 2025)', h: 'July 2025 se teen roles:\n• SDE Intern, PIET (June 2026 se abhi tak)\n• AI/ML Engineer, LinkedOut (September 2025 se February 2026)\n• AI Developer, RiyalVerse (July se August 2025)', chips: ['Tell me about LinkedOut', 'Tell me about RiyalVerse', 'Current job'], go: '#experience' },
    { id: 'now', q: ['current job', 'what is ishu doing now', 'where does ishu work now', 'present role', 'current company', 'currently working'], a: JOBS.piet.what, h: 'Abhi Ishu PIET, Panipat mein SDE intern hai (June 2026 se). Kaam: AI web apps, ML aur generative AI features Python, Flask aur REST APIs ke saath.', chips: ['Earlier jobs', 'Contact'], go: '#experience' },
    { id: 'edu', q: ['education', 'degree', 'qualification', 'college', 'which university', 'what did ishu study', 'btech', 'graduation', 'when did ishu graduate', 'passing year', 'branch', 'school', '10th class', '12th class', 'btech from where', 'where did ishu study', 'which college did ishu go to'], a: 'B.Tech in Computer Science and Engineering, specializing in AI and Data Science, at Panipat Institute of Engineering and Technology, 2022 to 2026 (70%).\nClass 12: Nav Durga Senior Secondary School, Jind, 2022 (70%).\nClass 10: Sanskar Bharti High School, Jind, 2020 (83%).', h: 'B.Tech CSE (AI aur Data Science), PIET Panipat, 2022 se 2026, 70%.\nClass 12: Nav Durga Senior Secondary School, Jind, 2022, 70%.\nClass 10: Sanskar Bharti High School, Jind, 2020, 83%.', chips: ['Certifications', 'Skills'], go: '#education' },
    { id: 'marks', q: ['marks', 'percentage', 'cgpa', 'gpa', 'grades', 'score in btech', 'how many marks'], a: 'B.Tech: 70%. Class 12: 70%. Class 10: 83%.', chips: ['Education', 'Skills'], go: '#education' },
    { id: 'skills', q: ['skills', 'technical skills', 'tech stack', 'what technologies does ishu know', 'what can ishu do', 'tools and libraries', 'expertise', 'programming languages', 'which languages can ishu code in', 'frameworks', 'coding languages', 'kya kya aata hai', 'ishu ko kya aata hai'], a: 'Languages: Python, C++, C#, SQL, JavaScript, HTML, CSS.\nML and data: PyTorch, TensorFlow, Keras, Scikit-learn, Pandas, NumPy, Matplotlib.\nVision: OpenCV, MediaPipe.\nAgents: LangGraph, AutoGen.\nWeb and apps: Flask, React, Node.js, Firebase, Unity.', h: 'Languages: Python, C++, C#, SQL, JavaScript, HTML, CSS.\nML: PyTorch, TensorFlow, Keras, Scikit-learn, Pandas, NumPy.\nVision: OpenCV, MediaPipe.\nAgents: LangGraph, AutoGen.\nWeb aur apps: Flask, React, Node.js, Firebase, Unity.', chips: ['Computer vision work', 'Generative AI work', 'Does Ishu know PyTorch?'], go: '#skills' },
    { id: 'vision', q: ['computer vision', 'computer vision work', 'image processing', 'hand tracking', 'face detection', 'vision projects'], a: 'Three projects use computer vision: Gesture to Voice reads hand signs with MediaPipe, Air Keyboard tracks fingers with OpenCV and MediaPipe, and Interview Platform detects facial expressions with face-api.js.', chips: ['Gesture to Voice', 'Air Keyboard', 'Interview Platform'] },
    { id: 'genai', q: ['generative ai', 'gen ai work', 'llm', 'large language models', 'agents', 'multi agent systems', 'agentic ai', 'prompt engineering', 'chatbots built'], a: 'ROBO runs a multi-agent pipeline on Gemini with a local Ollama backup. Interview Platform uses the Claude API. At RiyalVerse, Ishu prepared data from 200+ books for a custom LLM question answering model. LangGraph and AutoGen are on the skills list for multi-agent systems.', chips: ['ROBO', 'Interview Platform', 'Tell me about RiyalVerse'] },
    { id: 'ml', q: ['machine learning', 'machine learning work', 'ml models', 'recommendation system', 'regression classification', 'data science work', 'data analysis', 'model training', 'nlp', 'natural language processing', 'deep learning'], a: 'At LinkedOut, Ishu cleaned data from 300+ profiles for a recommendation engine, analyzed 50,000+ records, and built and deployed regression and classification models. At RiyalVerse the work covered machine learning, NLP and computer vision.', chips: ['Tell me about LinkedOut', 'Skills'], go: '#experience' },
    { id: 'web', q: ['web development', 'frontend', 'full stack', 'websites built', 'web apps', 'backend'], a: 'Swastik Care is a responsive clinic website, Gesture to Voice is a real-time web app, and Interview Platform is built in React. At PIET, Ishu builds AI web apps with Python, Flask and REST APIs.', chips: ['Swastik Care', 'Current job'] },
    { id: 'numbers', q: ['achievements', 'numbers', 'impact', 'results', 'accomplishments', 'what has ishu achieved', '50000 records', '50 students', '40 tools', '200 books'], a: 'From the resume: 50,000+ records analyzed, data from 300+ user profiles and 200+ academic books prepared, 50+ students mentored, data management made 30% more efficient, and 40+ tools built into ROBO.', chips: ['Work experience', 'Show the projects'] },
    { id: 'certs', q: ['certifications', 'certificates', 'courses', 'infosys springboard', 'hackathon', 'codex'], a: 'Artificial Intelligence Essentials and Python Programming (Infosys Springboard), AR/VR Technology (RiyalVerse), and the Codex 2.0 hackathon (Hackingly).', chips: ['Education', 'Leadership'], go: '#education' },
    { id: 'lead', q: ['leadership', 'extracurricular activities', 'volunteering', 'events organised', 'coordinator', 'edu leader summit', 'codecraft magazine', 'soft skills', 'teamwork', 'mentoring students', 'who mentored students'], a: 'Ishu coordinated the Edu Leader 4.0 Summit and college events at PIET, wrote for the department magazine Codecraft, and mentored 50+ students on AI/ML projects at RiyalVerse.', chips: ['Education', 'Contact'], go: '#education' },
    { id: 'contact', q: ['contact', 'how to contact ishu', 'email', 'email address', 'reach ishu', 'get in touch', 'message ishu', 'talk to ishu', 'linkedin', 'github profile', 'social media'], a: `Email is quickest: ${EMAIL}. Ishu is also on LinkedIn (linkedin.com/in/ishu-saini-b11928363) and GitHub (github.com/Ishu-kr).`, h: `Email sabse fast hai: ${EMAIL}. LinkedIn (ishu-saini-b11928363) aur GitHub (Ishu-kr) par bhi mil jaoge.`, chips: ['Copy the email', 'Open the resume'], go: '#contact' },
    { id: 'phone', q: ['phone number', 'mobile number', 'call ishu', 'whatsapp', 'contact number'], a: `Ishu keeps the phone number off this page. Please write to ${EMAIL} first.`, h: `Phone number is page par nahi hai. Pehle ${EMAIL} par likho.`, chips: ['Copy the email'] },
    { id: 'where', q: ['where does ishu live', 'location', 'which city', 'where is ishu from', 'hometown', 'based in', 'state', 'ishu kahan se hai'], a: 'Ishu is from Jind, Haryana, India, and works at PIET in Panipat.', h: 'Ishu Jind, Haryana se hai, aur PIET Panipat mein kaam chal raha hai.', chips: ['Contact', 'Current job'] },
    { id: 'resume', q: ['resume', 'cv', 'download resume', 'open resume', 'show resume', 'resume pdf', 'biodata'], a: 'Here’s the resume. It’s two pages, as a PDF.', h: 'Ye raha resume, do page ka PDF.', chips: ['Download the resume', 'Work experience'], go: '#resume' },
    { id: 'hire', q: ['why should we hire ishu', 'why hire', 'is ishu a good fit', 'strengths', 'what makes ishu different', 'should i hire ishu', 'recommend ishu'], a: 'Judge it from the work:\n• Ishu finishes things. Two projects are live and three have public code.\n• There’s real data experience: 50,000+ records and deployed models at LinkedOut.\n• The range is wide, from PyTorch and MediaPipe to React and Unity.\nTry a live project, then email Ishu.', h: 'Kaam dekh kar decide karo:\n• Do projects live hain, teen ka code public hai.\n• LinkedOut mein 50,000+ records aur deployed models.\n• PyTorch aur MediaPipe se lekar React aur Unity tak range hai.', chips: ['Which ones are live?', 'Open the resume', 'Copy the email'] },
    { id: 'avail', q: ['is ishu available', 'open to work', 'looking for a job', 'notice period', 'expected salary', 'salary', 'relocate', 'remote work', 'when can ishu join', 'freelance', 'hourly rate', 'ctc'], a: `That isn’t on the resume, so I won’t guess. Ask Ishu directly at ${EMAIL}.`, h: `Ye resume mein nahi hai, to guess nahi karna. Seedha Ishu se poocho: ${EMAIL}.`, chips: ['Copy the email', 'Current job'] },
    { id: 'private', q: ['age', 'how old is ishu', 'date of birth', 'married', 'girlfriend', 'boyfriend', 'religion', 'caste', 'family', 'father name', 'home address', 'hobbies', 'favourite food'], a: 'I only know Ishu’s work: projects, skills, jobs and education. For anything personal, ask Ishu.', chips: ['Who is Ishu?', 'Contact'] },
    { id: 'site', q: ['how was this website made', 'how did you build this site', 'website tech stack', 'who made this portfolio', 'how does the 3d work', 'what is this site built with'], a: 'HTML, CSS and JavaScript, with Three.js for the 3D and GSAP for scrolling. The hand is a 3D model bent by the 21 points MediaPipe tracks. The other scenes are up to 65,000 particles that move from one shape to the next.', chips: ['How do you work?', 'Use my hand'] },
    { id: 'bot', q: ['how do you work', 'are you chatgpt', 'are you ai', 'are you a real person', 'which model are you', 'who are you', 'what can you do', 'who made you', 'what is your name', 'help', 'tum kaun ho', 'aap kaun ho', 'tumhara naam kya hai'], a: 'I’m a small search model inside this page. I compare your question with notes from Ishu’s resume and answer with the closest one. I can also run this page: try “make it night”, “drive the bus” or “open the resume”. No server and no paid API.', h: 'Main is page ke andar chalne wala chhota search model hoon. Aapka sawaal Ishu ke resume notes se match hota hai. Page bhi chala sakte ho: “raat karo”, “bus chalao” ya “resume kholo” bolo.', chips: ['Make it night', 'Drive the bus', 'Open the resume'] },
    { id: 'hand', q: ['what is the hand doing', 'why is there a hand', 'what is the sign language at the top', 'what does the hand mean', 'spell the name'], a: 'The hand spells I-S-H-U in American Sign Language, which uses one hand per letter. A classifier reads its 21 points, and the letters get heavier as it gets surer. You can try it with your own hand.', chips: ['Use my hand'], go: '#home' },
    { id: 'earlier', q: ['e waste project', 'ewaste detection', 'car racing', 'reinforcement learning', 'ml agents', 'earlier projects', 'other projects', 'small projects'], a: 'Two earlier experiments: a computer vision app that detects e-waste for recycling, and a car that teaches itself to drive with reinforcement learning in Unity ML-Agents.', chips: ['Show the projects', 'GTA PIET'] },
    { id: 'thanks', q: ['thanks', 'thank you', 'ok thanks', 'great', 'awesome', 'nice', 'cool', 'shukriya', 'dhanyavad'], a: 'Glad to help. If you like the work, Ishu would enjoy an email.', h: 'Khushi hui! Kaam pasand aaya to Ishu ko email zaroor karna.', chips: ['Copy the email', 'Open the resume'] },
    { id: 'bye', q: ['bye', 'goodbye', 'see you', 'alvida', 'good night'], a: 'Bye! The resume and email are at the bottom of the page.', h: 'Alvida! Resume aur email page ke neeche hain.', chips: ['Open the resume', 'Contact'] },
  ];

  /* ---------- understanding a question ---------- */

  // Hinglish and Hindi words, turned into the English word the notes use
  const MEANS = { kaun: 'who', kon: 'who', koun: 'who', kya: 'what', kaha: 'where', kahan: 'where', kidhar: 'where', kab: 'when', kaise: 'how', kese: 'how', kitna: 'how', kitne: 'how', kitni: 'how', kyu: 'why', kyun: 'why', kyon: 'why', batao: 'tell', bata: 'tell', btao: 'tell', bataiye: 'tell', dikhao: 'show', dikha: 'show', dikhaiye: 'show', kholo: 'open', khol: 'open', banaya: 'built', banaye: 'built', bnaya: 'built', padhai: 'education', padhaai: 'education', padha: 'study', naukri: 'job', kaam: 'work', anubhav: 'experience', sampark: 'contact', naam: 'name', rehta: 'live', rehti: 'live', rehte: 'live', ghar: 'hometown', number: 'number', raat: 'night', din: 'day', chalao: 'drive', karu: 'do', abhi: 'now', shaadi: 'married', umar: 'age', umr: 'age', madad: 'help', hunar: 'skills', gaadi: 'bus', haath: 'hand', awaaz: 'voice', projekt: 'projects', project: 'projects', proj: 'projects', skill: 'skills', cert: 'certifications', certificate: 'certifications', certification: 'certifications', exp: 'experience', edu: 'education', mail: 'email', gmail: 'email', cv: 'resume', biodata: 'resume', mobile: 'phone', hiring: 'hire', companies: 'company', jobs: 'job', worked: 'work', working: 'work', studied: 'study', made: 'built', make: 'built', created: 'built', create: 'built', developed: 'built', done: 'built', technologies: 'tech', technology: 'tech', stack: 'tech',
    'कौन': 'who', 'क्या': 'what', 'कहाँ': 'where', 'कहां': 'where', 'कैसे': 'how', 'बताओ': 'tell', 'दिखाओ': 'show', 'खोलो': 'open', 'प्रोजेक्ट': 'projects', 'प्रोजेक्ट्स': 'projects', 'अनुभव': 'experience', 'काम': 'work', 'नौकरी': 'job', 'पढ़ाई': 'education', 'शिक्षा': 'education', 'संपर्क': 'contact', 'ईमेल': 'email', 'रिज्यूमे': 'resume', 'स्किल': 'skills', 'स्किल्स': 'skills', 'नाम': 'name', 'नमस्ते': 'hello', 'धन्यवाद': 'thanks', 'शुक्रिया': 'thanks', 'रात': 'night', 'रोबो': 'robo', 'ईशु': 'ishu', 'इशु': 'ishu' };
  const HINGLISH = new Set('kaun kon kya kaha kahan kab kaise kese kitna kitne kitni kyu kyun batao bata btao bataiye dikhao dikha kholo hai hain ho ka ki ke ko mein me se aur nahi haan bhai uska uski iska iski karo karna chalao raat padhai naukri kaam banaya banaye aata aati aate chahiye wala wali ne abhi zara mujhe raha rahi'.split(' '));
  const SMALL = new Set('a an the is are was were of to in on for with at by and or his her their him he she they them ishu ishus kumar saini do does did can could would will please me i you your my about it its that this there any some have has had be been s ka ki ke ko hai hain ho mein se aur ne kuch thoda sab bhai zara mujhe iska uska uski iski na ji sir maam yaar raha rahi karo'.split(' '));

  const clean = (t) => t.toLowerCase().normalize('NFC').replace(/[’'`]/g, '').replace(/c\s*\+\+/g, 'cpp').replace(/c\s*#/g, 'csharp').replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
  const has = (text, phrase) => ` ${text} `.includes(` ${clean(phrase)} `);

  // Letters to change to turn one word into another, so typos still match
  function edits(a, b) {
    if (Math.abs(a.length - b.length) > 2) return 9;
    const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
    return d[a.length][b.length];
  }

  const words = (text) => clean(text).split(' ').map((w) => MEANS[w] || w);
  const vocab = new Set(), rarity = {};
  const examples = NOTES.flatMap((n) => n.q.map((q) => ({ note: n, w: words(q) })));
  examples.forEach((e) => new Set(e.w).forEach((w) => { vocab.add(w); rarity[w] = (rarity[w] || 0) + 1; }));
  const ASKING = new Set(['who', 'what', 'where', 'when', 'how', 'why', 'which']), DOING = new Set(['tell', 'show', 'open', 'see', 'give', 'know', 'want', 'today']);
  const value = (w) => (SMALL.has(w) ? 0.12 : DOING.has(w) ? 0.22 : ASKING.has(w) ? 0.5 : 1) * Math.log(1 + examples.length / (rarity[w] || 0.6));
  const names = [...Object.values(PROJECTS), ...Object.values(JOBS)].flatMap((p) => p.names.flatMap((n) => n.split(' '))).filter((w) => w.length > 4);

  function correct(w) {
    if (vocab.has(w) || SMALL.has(w) || HINGLISH.has(w) || w.length < 4) return w;
    let best = w, least = w.length > 6 ? 2.5 : 1.5;
    for (const v of vocab) if (v.length > 3) { const d = edits(w, v) + (v[0] === w[0] ? 0 : 0.8); if (d < least) { least = d; best = v; } }
    return best;
  }
  function vector(list) {
    const v = {};
    list.forEach((w, i) => { v[w] = (v[w] || 0) + value(w); if (i) { const p = list[i - 1] + ' ' + w; v[p] = (v[p] || 0) + 0.6 * Math.min(value(w), value(list[i - 1])); } });
    return v;
  }
  const size = (v) => Math.sqrt(Object.values(v).reduce((s, x) => s + x * x, 0)) || 1;
  examples.forEach((e) => { e.v = vector(e.w); e.size = size(e.v); });

  function search(text) {
    const q = vector(words(text).map(correct)), len = size(q);
    let best = null, score = 0;
    for (const e of examples) {
      let dot = 0;
      for (const k in q) if (e.v[k]) dot += q[k] * e.v[k];
      const s = dot / (len * e.size);
      if (s > score) { score = s; best = e.note; }
    }
    return { note: best, score };
  }

  // Finds a project, job or skill by name, allowing small typos in long words
  function named(text, table) {
    let hit = null, long = 0;
    const list = text.split(' ').map((w) => (w.length > 4 && !vocab.has(w) ? names.find((n) => edits(w, n) <= (n.length > 7 ? 2 : 1)) || w : w)).join(' ');
    for (const key in table) for (const n of table[key].names) if ((has(text, n) || has(list, n)) && n.length > long) { hit = key; long = n.length; }
    return hit;
  }

  function createBrain() {
    let last = null; // the project being talked about, so "what tech did it use?" works

    const project = (key, extra) => {
      const p = PROJECTS[key];
      last = key;
      return { ...extra, chips: [`Show me ${p.name}`, 'What was it built with?', ...(p.live ? [`Open ${p.name}`] : p.code ? ['See the code'] : [])], topic: p.name };
    };

    return function answer(raw) {
      const text = clean(raw), w = words(raw), hin = text.split(' ').some((x) => HINGLISH.has(x) && !['me', 'ho', 'ne', 'se'].includes(x));
      const any = (...l) => l.some((x) => w.includes(x) || has(text, x));
      const say = (en, hi) => (hin && hi ? hi : en);
      if (!text) return { text: 'Type a question and I’ll look it up.', chips: ['Show the projects', 'Skills'] };

      const wantsShow = any('show', 'open', 'go', 'take', 'scroll', 'visit', 'see', 'launch', 'jump'), wantsTech = any('tech', 'built with', 'tools', 'language', 'languages', 'library', 'libraries', 'framework', 'which api', 'coded', 'kisme', 'kis me');
      const wantsLink = any('link', 'links', 'live', 'demo', 'url', 'website link', 'try', 'code', 'github', 'repo', 'source');
      const about = named(text, PROJECTS), job = named(text, JOBS);
      if (/^(hi+|hy+|hello|hey+|namaste|hola|yo)\b/.test(text) && w.length <= 3 && (!about || about === 'robo')) return { text: say(NOTES[0].a, NOTES[0].h), chips: NOTES[0].chips, id: 'hello' };

      /* things Robo can do on the page */
      if (any('night', 'dark') && !any('good night')) return { text: say('Done. It’s night on the campus, and the windows are lit.', 'Ho gaya. Campus par raat hai, windows jal gayi.'), act: ['night', true], did: 'Used: scroll to GTA PIET, switch to night', chips: ['Make it day', 'Drive the bus'] };
      if (any('make it day', 'daytime', 'day mode') || (w.includes('day') && w.length < 5)) return { text: say('The sun is back over the campus.', 'Din ho gaya campus par.'), act: ['night', false], did: 'Used: scroll to GTA PIET, switch to day', chips: ['Make it night', 'Drive the bus'] };
      if (any('drive') || (any('bus') && any('start', 'run', 'move'))) return { text: say('The bus is yours. Use the arrow keys, or hold the campus and it follows.', 'Bus aapki. Arrow keys use karo, ya campus par press karke rakho.'), act: ['drive', true], did: 'Used: scroll to GTA PIET, start the bus', chips: ['Make it night'] };
      if ((any('hand', 'camera', 'webcam') && any('use', 'my', 'try', 'on', 'start', 'enable', 'control', 'open')) && !about) return { text: 'Allow the camera when your browser asks. Your video stays on this device.', act: ['camera', true], did: 'Used: camera control', chips: ['What is the hand doing?'] };
      if (any('stop', 'pause') && any('animation', 'animations', 'motion', 'moving', 'movement')) return { text: 'Motion is paused. The button at the bottom of the page turns it back on.', act: ['motion', false], did: 'Used: pause motion', chips: ['Show the projects'] };
      if (any('copy') && any('email', 'address', 'id')) return { text: `Copied: ${EMAIL}`, act: ['copy'], did: 'Used: copy to clipboard', chips: ['Open the resume'] };
      if (any('download') && any('resume')) return { text: say('Downloading the resume now.', 'Resume download ho raha hai.'), act: ['download'], did: 'Used: download the PDF', chips: ['Work experience', 'Contact'] };

      /* projects, by name or as a follow-up */
      const follow = !about && !job && last && (wantsTech || wantsLink || wantsShow || any('more', 'detail', 'details', 'explain')) && (any('it', 'its', 'this', 'that', 'iska', 'isme', 'usme', 'more') || w.filter((x) => !SMALL.has(x)).length <= 2) && !any('projects', 'which', 'resume', 'skills', 'experience', 'education', 'contact', 'email', 'linkedin', 'ishu', 'site', 'page');
      const key = about || (follow ? last : null);
      if (key) {
        const p = PROJECTS[key];
        if (wantsTech && !wantsLink) return project(key, { text: `${p.name} is built with ${p.tech}.` });
        if (wantsLink || (any('open') && (p.live || p.code))) {
          const to = any('code', 'github', 'repo', 'source') ? p.code : p.live || p.code;
          if (to) return project(key, { text: `Opening ${p.name}${to === p.code ? ' on GitHub' : ''}: ${to.replace('https://', '').replace(/\/$/, '')}`, act: ['open', to], did: 'Used: open a link in a new tab' });
          return project(key, { text: `${p.name} has no public link yet. Email Ishu at ${EMAIL} for a demo. You can see how it works on this page.` });
        }
        return project(key, { text: say(p.what, p.hi), act: wantsShow ? ['go', p.go] : null, did: wantsShow ? `Used: scroll to ${p.name}` : '' });
      }

      /* jobs */
      if (job && !any('college', 'study', 'education', 'btech', 'degree')) return { text: JOBS[job].what, chips: ['All jobs', 'Skills', 'Contact'], act: wantsShow ? ['go', '#experience'] : null, topic: JOBS[job].name };

      /* skills, by name */
      const skill = SKILLS.filter(([, alt]) => alt.some((x) => has(text, x)));
      if (skill.length) {
        const parts = skill.slice(0, 4).map(([n, , used]) => (used ? `${n}: yes, used in ${used}.` : `${n}: yes, it’s on the skills list.`));
        return { text: parts.join('\n'), chips: ['All skills', 'Show the projects'], topic: 'Skills' };
      }
      const missing = NOT_LISTED.find((x) => has(text, x));
      if (missing) return { text: `I can’t find ${missing.replace(/^./, (c) => c.toUpperCase())} on Ishu’s resume. Ask Ishu directly, or look at what is there: Python, PyTorch, TensorFlow, OpenCV, MediaPipe, LangGraph, Flask, React and more.`, chips: ['All skills', 'Copy the email'], topic: 'Skills' };

      /* everything else: closest note */
      const { note, score } = search(raw);
      if (note && score >= 0.34) {
        if (!['projects', 'live', 'best'].includes(note.id)) last = null;
        return { text: say(note.a, note.h), chips: note.chips, act: wantsShow && note.go ? ['go', note.go] : null, did: wantsShow && note.go ? 'Used: scroll the page' : '', id: note.id, score };
      }
      return { text: say(`I don’t have that in my notes, and I’d rather not guess. Try one of these, or ask Ishu at ${EMAIL}.`, `Ye mere notes mein nahi hai, aur guess karna theek nahi. Inme se kuch poocho, ya Ishu ko email karo: ${EMAIL}.`), chips: ['Who is Ishu?', 'Show the projects', 'Skills', 'Contact'], id: 'unknown', score };
    };
  }

  if (typeof document === 'undefined') { module.exports = { createBrain, NOTES, PROJECTS }; return; }

  /* ---------- chat window ---------- */

  const $ = (s) => document.querySelector(s);
  const box = $('#bot'), opener = $('#bot-button'), log = $('#bot-log'), chips = $('#bot-chips'), form = $('#bot-form'), input = $('#bot-input'), sound = $('#bot-sound'), mic = $('#bot-mic');
  const brain = createBrain();
  let voice = false, started = false, busy = 0;

  function bubble(who, text, small) {
    const m = document.createElement('div');
    m.className = 'msg ' + who;
    // Turn plain addresses into links without ever treating text as HTML
    text.split(/(\b[\w.]+@[\w.]+\w|\b(?:[\w-]+\.vercel\.app|github\.com\/[\w/-]+|linkedin\.com\/in\/[\w-]+))/g).forEach((part, i) => {
      if (i % 2) { const a = document.createElement('a'); a.textContent = part; a.href = part.includes('@') ? 'mailto:' + part : 'https://' + part; if (!part.includes('@')) { a.target = '_blank'; a.rel = 'noopener'; } m.append(a); } else m.append(part);
    });
    if (small) { const s = document.createElement('small'); s.textContent = small; m.append(s); }
    log.append(m); log.scrollTop = log.scrollHeight;
    return m;
  }
  function setChips(list) {
    chips.textContent = '';
    (list || []).forEach((t) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.addEventListener('click', () => ask(t)); chips.append(b); });
    chips.scrollLeft = 0;
  }

  const phone = () => innerWidth < 900;
  function run([what, arg]) { // the few tools Robo has for this page
    const P = window.Page || {};
    if (['go', 'night', 'drive', 'camera'].includes(what) && arg !== false && phone()) toggle(false);
    if (what === 'go') P.goTo(arg);
    if (what === 'night') { P.goTo('#gta-piet'); P.night(arg); }
    if (what === 'drive') { P.goTo('#gta-piet'); setTimeout(() => P.drive(true), 1900); }
    if (what === 'camera') P.camera(true);
    if (what === 'motion') P.motion(arg);
    if (what === 'copy') P.copyMail();
    if (what === 'open') window.open(arg, '_blank', 'noopener');
    if (what === 'download') { const a = document.createElement('a'); a.href = 'assets/Ishu_Kumar_Resume.pdf'; a.download = 'Ishu_Kumar_Resume.pdf'; document.body.append(a); a.click(); a.remove(); }
  }

  function ask(text) {
    text = text.trim();
    if (!text) return;
    bubble('me', text); setChips([]);
    const r = brain(text), turn = ++busy;
    // Links and downloads must happen during the click, or browsers block them.
    if (r.act && ['open', 'download', 'copy'].includes(r.act[0])) run(r.act);
    const wait = document.createElement('div');
    wait.className = 'msg robo wait'; wait.append(...[1, 2, 3].map(() => document.createElement('i'))); wait.setAttribute('aria-hidden', 'true');
    log.append(wait); log.scrollTop = log.scrollHeight;
    setTimeout(() => {
      wait.remove();
      const how = r.did || (r.score && r.id !== 'unknown' ? `Closest note: ${r.id}, ${Math.round(r.score * 100)}% match` : '');
      bubble('robo', r.text, how);
      if (turn === busy) setChips(r.chips);
      if (voice && window.Page) Page.speak(r.text.replace(/•/g, ''), 'en');
      if (r.act && !['open', 'download', 'copy'].includes(r.act[0])) setTimeout(() => run(r.act), 350);
    }, 420 + Math.min(500, r.text.length * 2));
  }

  function toggle(open) {
    document.body.classList.toggle('chatting', open);
    box.hidden = !open; opener.hidden = open; opener.setAttribute('aria-expanded', String(open));
    if (open) {
      if (!started) { started = true; bubble('robo', NOTES[0].a); setChips(['Show the projects', 'Does Ishu know PyTorch?', 'Experience batao', 'Make it night', 'Open the resume']); }
      if (!phone()) input.focus();
    } else opener.focus({ preventScroll: true });
  }
  opener.addEventListener('click', () => toggle(true));
  $('#bot-close').addEventListener('click', () => toggle(false));
  box.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); toggle(false); } });
  form.addEventListener('submit', (e) => { e.preventDefault(); ask(input.value); input.value = ''; });
  sound.addEventListener('click', () => {
    voice = !voice; sound.setAttribute('aria-pressed', String(voice)); sound.textContent = voice ? 'Voice on' : 'Voice off';
    if (!voice && 'speechSynthesis' in window) speechSynthesis.cancel();
  });
  if (!('speechSynthesis' in window)) sound.hidden = true;

  const Listen = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (Listen) {
    const ear = new Listen(); let on = false;
    ear.lang = 'en-IN'; ear.interimResults = true;
    mic.hidden = false;
    const label = mic.querySelector('span'), stop = () => { on = false; mic.classList.remove('live'); label.textContent = 'Speak'; };
    ear.onresult = (e) => { const r = e.results[0]; input.value = r[0].transcript; if (r.isFinal) { ask(input.value); input.value = ''; } };
    ear.onend = stop;
    ear.onerror = (e) => { stop(); if (e.error === 'not-allowed') bubble('robo', 'The browser blocked the microphone. Allow it in the address bar, or just type.'); };
    mic.addEventListener('click', () => { if (on) return ear.stop(); try { ear.start(); on = true; mic.classList.add('live'); label.textContent = 'Listening'; } catch (_) { stop(); } });
  }
})();
