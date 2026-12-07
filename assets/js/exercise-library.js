/* MZA original bilingual exercise-name index. Linked demonstrations only; no copied media.
 * NASM Exercise Library (nasm.org/resource-center/exercise-library/):
 * Goblet squat (goblet-squat), Bulgarian split squat (bulgarian-split-squat), and Push-up (push-up).
 */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.MZAExerciseLibrary=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const categories={strength:['Strength','القوة'],core:['Core','الجذع'],run:['Running','الجري'],mobility:['Mobility','المرونة'],bike:['Cycling','الدراجات'],swim:['Swimming','السباحة'],recovery:['Recovery','الاستشفاء']};
const sport={strength:'strength',core:'strength',run:'run',mobility:'recovery',bike:'bike',swim:'swim',recovery:'recovery'};
const catalog=[
 {
  "id": "mza-1",
  "videoId": "nfX7IFK9UNI",
  "category": "strength",
  "en": "Goblet squat",
  "ar": "القرفصاء بالدمبل",
  "muscle": "Legs / الساقان",
  "equipment": "Dumbbell / دمبل"
 },
 {
  "id": "mza-2",
  "category": "strength",
  "en": "Bodyweight squat",
  "ar": "القرفصاء بوزن الجسم",
  "muscle": "Legs / الساقان",
  "equipment": "None / بدون معدات"
 },
 {
  "id": "mza-3",
  "category": "strength",
  "en": "Barbell back squat",
  "ar": "القرفصاء بالبار الخلفي",
  "muscle": "Legs / الساقان",
  "equipment": "Barbell / بار"
 },
 {
  "id": "mza-4",
  "category": "strength",
  "en": "Front squat",
  "ar": "القرفصاء الأمامية",
  "muscle": "Legs / الساقان",
  "equipment": "Barbell / بار"
 },
 {
  "id": "mza-5",
  "category": "strength",
  "en": "Romanian deadlift",
  "ar": "الرفعة المميتة الرومانية",
  "muscle": "Hamstrings / العضلات الخلفية للفخذ",
  "equipment": "Dumbbell or barbell / دمبل أو بار"
 },
 {
  "id": "mza-6",
  "category": "strength",
  "en": "Conventional deadlift",
  "ar": "الرفعة المميتة التقليدية",
  "muscle": "Posterior chain / العضلات الخلفية",
  "equipment": "Barbell / بار"
 },
 {
  "id": "mza-7",
  "category": "strength",
  "en": "Single-leg Romanian deadlift",
  "ar": "الرفعة الرومانية بساق واحدة",
  "muscle": "Hamstrings / العضلات الخلفية للفخذ",
  "equipment": "Dumbbell / دمبل"
 },
 {
  "id": "mza-8",
  "category": "strength",
  "en": "Step-up",
  "ar": "الصعود على صندوق",
  "muscle": "Legs / الساقان",
  "equipment": "Box / صندوق"
 },
 {
  "id": "mza-9",
  "category": "strength",
  "en": "Lateral step-down",
  "ar": "النزول الجانبي من صندوق",
  "muscle": "Legs / الساقان",
  "equipment": "Box / صندوق"
 },
 {
  "id": "mza-10",
  "category": "strength",
  "en": "Reverse lunge",
  "ar": "الاندفاع للخلف",
  "muscle": "Legs / الساقان",
  "equipment": "None / بدون معدات"
 },
 {
  "id": "mza-11",
  "category": "strength",
  "en": "Forward lunge",
  "ar": "الاندفاع للأمام",
  "muscle": "Legs / الساقان",
  "equipment": "None / بدون معدات"
 },
 {
  "id": "mza-12",
  "videoId": "hbw7hdyOpq0",
  "category": "strength",
  "en": "Bulgarian split squat",
  "ar": "القرفصاء البلغارية",
  "muscle": "Legs / الساقان",
  "equipment": "Bench / مقعد"
 },
 {
  "id": "mza-13",
  "category": "strength",
  "en": "Standing calf raise",
  "ar": "رفع الكعب واقفاً",
  "muscle": "Calves / عضلات السمانة",
  "equipment": "None / بدون معدات"
 },
 {
  "id": "mza-14",
  "category": "strength",
  "en": "Seated calf raise",
  "ar": "رفع الكعب جالساً",
  "muscle": "Calves / عضلات السمانة",
  "equipment": "Machine or dumbbell / جهاز أو دمبل"
 },
 {
  "id": "mza-15",
  "category": "strength",
  "en": "Single-leg calf raise",
  "ar": "رفع الكعب بساق واحدة",
  "muscle": "Calves / عضلات السمانة",
  "equipment": "None / بدون معدات"
 },
 {
  "id": "mza-16",
  "category": "strength",
  "en": "Glute bridge",
  "ar": "جسر الأرداف",
  "muscle": "Glutes / الأرداف",
  "equipment": "None / بدون معدات"
 },
 {
  "id": "mza-17",
  "category": "strength",
  "en": "Single-leg glute bridge",
  "ar": "جسر الأرداف بساق واحدة",
  "muscle": "Glutes / الأرداف",
  "equipment": "None / بدون معدات"
 },
 {
  "id": "mza-18",
  "category": "strength",
  "en": "Hip thrust",
  "ar": "دفع الحوض",
  "muscle": "Glutes / الأرداف",
  "equipment": "Bench / مقعد"
 },
 {
  "id": "mza-19",
  "category": "strength",
  "en": "Leg press",
  "ar": "ضغط الساقين",
  "muscle": "Legs / الساقان",
  "equipment": "Machine / جهاز"
 },
 {
  "id": "mza-20",
  "category": "strength",
  "en": "Leg curl",
  "ar": "ثني الساق",
  "muscle": "Hamstrings / العضلات الخلفية للفخذ",
  "equipment": "Machine / جهاز"
 },
 {
  "id": "mza-21",
  "category": "strength",
  "en": "Leg extension",
  "ar": "مد الساق",
  "muscle": "Quadriceps / العضلات الأمامية للفخذ",
  "equipment": "Machine / جهاز"
 },
 {
  "id": "mza-22",
  "videoId": "WDIpL0pjun0",
  "category": "strength",
  "en": "Push-up",
  "ar": "تمرين الضغط",
  "muscle": "Chest / الصدر",
  "equipment": "None / بدون معدات"
 },
 {
  "id": "mza-23",
  "category": "strength",
  "en": "Incline push-up",
  "ar": "الضغط المائل",
  "muscle": "Chest / الصدر",
  "equipment": "Bench / مقعد"
 },
 {
  "id": "mza-24",
  "category": "strength",
  "en": "Dumbbell bench press",
  "ar": "ضغط الصدر بالدمبل",
  "muscle": "Chest / الصدر",
  "equipment": "Dumbbell / دمبل"
 },
 {
  "id": "mza-25",
  "category": "strength",
  "en": "Barbell bench press",
  "ar": "ضغط الصدر بالبار",
  "muscle": "Chest / الصدر",
  "equipment": "Barbell / بار"
 },
 {
  "id": "mza-26",
  "category": "strength",
  "en": "Dumbbell overhead press",
  "ar": "ضغط الكتف بالدمبل",
  "muscle": "Shoulders / الكتفان",
  "equipment": "Dumbbell / دمبل"
 },
 {
  "id": "mza-27",
  "category": "strength",
  "en": "Dumbbell lateral raise",
  "ar": "الرفع الجانبي للدمبل",
  "muscle": "Shoulders / الكتفان",
  "equipment": "Dumbbell / دمبل"
 },
 {
  "id": "mza-28",
  "category": "strength",
  "en": "Single-arm dumbbell row",
  "ar": "السحب بالدمبل بذراع واحدة",
  "muscle": "Back / الظهر",
  "equipment": "Dumbbell / دمبل"
 },
 {
  "id": "mza-29",
  "category": "strength",
  "en": "Resistance band row",
  "ar": "السحب بالشريط المطاطي",
  "muscle": "Back / الظهر",
  "equipment": "Band / شريط مطاطي"
 },
 {
  "id": "mza-30",
  "category": "strength",
  "en": "Lat pulldown",
  "ar": "السحب العلوي",
  "muscle": "Back / الظهر",
  "equipment": "Machine / جهاز"
 },
 {
  "id": "mza-31",
  "category": "strength",
  "en": "Pull-up",
  "ar": "العقلة",
  "muscle": "Back / الظهر",
  "equipment": "Pull-up bar / عقلة"
 },
 {
  "id": "mza-32",
  "category": "strength",
  "en": "Seated cable row",
  "ar": "السحب بالكابل جالساً",
  "muscle": "Back / الظهر",
  "equipment": "Cable / كابل"
 },
 {
  "id": "mza-33",
  "category": "strength",
  "en": "Biceps curl",
  "ar": "ثني الذراع للعضلة ذات الرأسين",
  "muscle": "Arms / الذراعان",
  "equipment": "Dumbbell / دمبل"
 },
 {
  "id": "mza-34",
  "category": "strength",
  "en": "Triceps pushdown",
  "ar": "مد الذراع للأسفل بالكابل",
  "muscle": "Arms / الذراعان",
  "equipment": "Cable / كابل"
 },
 {
  "id": "mza-35",
  "category": "strength",
  "en": "Farmer carry",
  "ar": "المشي بحمل الأوزان",
  "muscle": "Full body / الجسم كاملاً",
  "equipment": "Dumbbell / دمبل"
 },
 {
  "id": "mza-36",
  "category": "core",
  "en": "Forearm plank",
  "ar": "البلانك على الساعدين",
  "muscle": "Core / الجذع",
  "equipment": "None / بدون معدات"
 },
 {
  "id": "mza-37",
  "category": "core",
  "en": "Side plank",
  "ar": "البلانك الجانبي",
  "muscle": "Core / الجذع",
  "equipment": "None / بدون معدات"
 },
 {
  "id": "mza-38",
  "category": "core",
  "en": "Dead bug",
  "ar": "تمرين الحشرة الميتة",
  "muscle": "Core / الجذع",
  "equipment": "None / بدون معدات"
 },
 {
  "id": "mza-39",
  "category": "core",
  "en": "Bird dog",
  "ar": "مد الذراع والساق المتقابلة",
  "muscle": "Core / الجذع",
  "equipment": "None / بدون معدات"
 },
 {
  "id": "mza-40",
  "category": "core",
  "en": "Pallof press",
  "ar": "مقاومة دوران الجذع",
  "muscle": "Core / الجذع",
  "equipment": "Band / شريط مطاطي"
 },
 {
  "id": "mza-41",
  "category": "core",
  "en": "Mountain climber",
  "ar": "متسلق الجبال",
  "muscle": "Core / الجذع",
  "equipment": "None / بدون معدات"
 },
 {
  "id": "mza-42",
  "category": "core",
  "en": "Hollow hold",
  "ar": "الثبات بوضعية التجويف",
  "muscle": "Core / الجذع",
  "equipment": "None / بدون معدات"
 },
 {
  "id": "mza-43",
  "category": "core",
  "en": "Reverse crunch",
  "ar": "تمرين البطن العكسي",
  "muscle": "Core / الجذع",
  "equipment": "None / بدون معدات"
 },
 {
  "id": "mza-44",
  "category": "run",
  "en": "Easy run",
  "ar": "الجري السهل",
  "muscle": "Aerobic / التحمل الهوائي",
  "equipment": "None / بدون معدات"
 },
 {
  "id": "mza-45",
  "category": "run",
  "en": "Long run",
  "ar": "الجري الطويل",
  "muscle": "Endurance / التحمل",
  "equipment": "None / بدون معدات"
 },
 {
  "id": "mza-46",
  "category": "run",
  "en": "Tempo run",
  "ar": "جري التمبو",
  "muscle": "Threshold / العتبة",
  "equipment": "None / بدون معدات"
 },
 {
  "id": "mza-47",
  "category": "run",
  "en": "Threshold intervals",
  "ar": "فترات الجري عند العتبة",
  "muscle": "Threshold / العتبة",
  "equipment": "None / بدون معدات"
 },
 {
  "id": "mza-48",
  "category": "run",
  "en": "Running intervals",
  "ar": "فترات الجري المتقطعة",
  "muscle": "Speed / السرعة",
  "equipment": "Track optional / مضمار اختياري"
 },
 {
  "id": "mza-49",
  "category": "run",
  "en": "Hill repeats",
  "ar": "تكرارات صعود المرتفعات",
  "muscle": "Power / القوة",
  "equipment": "Hill / مرتفع"
 },
 {
  "id": "mza-50",
  "category": "run",
  "en": "Strides",
  "ar": "تسارعات قصيرة",
  "muscle": "Technique / التقنية",
  "equipment": "None / بدون معدات"
 },
 {
  "id": "mza-51",
  "category": "run",
  "en": "Recovery run",
  "ar": "جري الاستشفاء",
  "muscle": "Recovery / الاستشفاء",
  "equipment": "None / بدون معدات"
 },
 {
  "id": "mza-52",
  "category": "run",
  "en": "Fartlek",
  "ar": "جري الفارتلك",
  "muscle": "Speed / السرعة",
  "equipment": "None / بدون معدات"
 },
 {
  "id": "mza-53",
  "category": "run",
  "en": "Progression run",
  "ar": "الجري التصاعدي",
  "muscle": "Pacing / الوتيرة",
  "equipment": "None / بدون معدات"
 },
 {
  "id": "mza-54",
  "category": "run",
  "en": "High knees drill",
  "ar": "تمرين رفع الركبتين",
  "muscle": "Technique / التقنية",
  "equipment": "None / بدون معدات"
 },
 {
  "id": "mza-55",
  "category": "run",
  "en": "A-skip drill",
  "ar": "تمرين الوثب A-skip",
  "muscle": "Technique / التقنية",
  "equipment": "None / بدون معدات"
 },
 {
  "id": "mza-56",
  "category": "run",
  "en": "Easy jog warm-up",
  "ar": "هرولة للإحماء",
  "muscle": "Warm-up / الإحماء",
  "equipment": "None / بدون معدات"
 },
 {
  "id": "mza-57",
  "category": "mobility",
  "en": "Hip flexor stretch",
  "ar": "إطالة مثنيات الورك",
  "muscle": "Hips / الوركان",
  "equipment": "None / بدون معدات"
 },
 {
  "id": "mza-58",
  "category": "mobility",
  "en": "Hamstring stretch",
  "ar": "إطالة خلف الفخذ",
  "muscle": "Hamstrings / خلف الفخذ",
  "equipment": "None / بدون معدات"
 },
 {
  "id": "mza-59",
  "category": "mobility",
  "en": "Calf stretch",
  "ar": "إطالة السمانة",
  "muscle": "Calves / السمانة",
  "equipment": "Wall / جدار"
 },
 {
  "id": "mza-60",
  "category": "mobility",
  "en": "Quadriceps stretch",
  "ar": "إطالة مقدمة الفخذ",
  "muscle": "Quadriceps / مقدمة الفخذ",
  "equipment": "None / بدون معدات"
 },
 {
  "id": "mza-61",
  "category": "mobility",
  "en": "Ankle mobility",
  "ar": "تحريك مفصل الكاحل",
  "muscle": "Ankles / الكاحلان",
  "equipment": "Wall / جدار"
 },
 {
  "id": "mza-62",
  "category": "mobility",
  "en": "Hip circles",
  "ar": "دوائر الورك",
  "muscle": "Hips / الوركان",
  "equipment": "None / بدون معدات"
 },
 {
  "id": "mza-63",
  "category": "mobility",
  "en": "Leg swings",
  "ar": "تأرجح الساق",
  "muscle": "Hips / الوركان",
  "equipment": "None / بدون معدات"
 },
 {
  "id": "mza-64",
  "category": "mobility",
  "en": "Thoracic rotation",
  "ar": "دوران الجزء الصدري من العمود الفقري",
  "muscle": "Back / الظهر",
  "equipment": "None / بدون معدات"
 },
 {
  "id": "mza-65",
  "category": "mobility",
  "en": "Cat cow",
  "ar": "تمرين القط والبقرة",
  "muscle": "Spine / العمود الفقري",
  "equipment": "Mat / بساط"
 },
 {
  "id": "mza-66",
  "category": "mobility",
  "en": "World's greatest stretch",
  "ar": "إطالة الورك والجذع المركبة",
  "muscle": "Full body / الجسم كاملاً",
  "equipment": "None / بدون معدات"
 },
 {
  "id": "mza-67",
  "category": "mobility",
  "en": "90/90 hip rotation",
  "ar": "دوران الورك 90/90",
  "muscle": "Hips / الوركان",
  "equipment": "None / بدون معدات"
 },
 {
  "id": "mza-68",
  "category": "mobility",
  "en": "Foam rolling calves",
  "ar": "تدليك السمانة بأسطوانة",
  "muscle": "Calves / السمانة",
  "equipment": "Foam roller / أسطوانة"
 },
 {
  "id": "mza-69",
  "category": "bike",
  "en": "Easy cycling",
  "ar": "ركوب الدراجة بسهولة",
  "muscle": "Aerobic / التحمل الهوائي",
  "equipment": "Bike / دراجة"
 },
 {
  "id": "mza-70",
  "category": "bike",
  "en": "Cycling intervals",
  "ar": "فترات ركوب الدراجة",
  "muscle": "Speed / السرعة",
  "equipment": "Bike / دراجة"
 },
 {
  "id": "mza-71",
  "category": "bike",
  "en": "Long endurance ride",
  "ar": "ركوب الدراجة لمسافة طويلة",
  "muscle": "Endurance / التحمل",
  "equipment": "Bike / دراجة"
 },
 {
  "id": "mza-72",
  "category": "bike",
  "en": "Cadence drills",
  "ar": "تمارين معدل تدوير الدواسات",
  "muscle": "Technique / التقنية",
  "equipment": "Bike / دراجة"
 },
 {
  "id": "mza-73",
  "category": "bike",
  "en": "Recovery ride",
  "ar": "ركوب الدراجة للاستشفاء",
  "muscle": "Recovery / الاستشفاء",
  "equipment": "Bike / دراجة"
 },
 {
  "id": "mza-74",
  "category": "swim",
  "en": "Easy freestyle",
  "ar": "سباحة حرة سهلة",
  "muscle": "Aerobic / التحمل الهوائي",
  "equipment": "Pool / مسبح"
 },
 {
  "id": "mza-75",
  "category": "swim",
  "en": "Freestyle intervals",
  "ar": "فترات السباحة الحرة",
  "muscle": "Speed / السرعة",
  "equipment": "Pool / مسبح"
 },
 {
  "id": "mza-76",
  "category": "swim",
  "en": "Kickboard drill",
  "ar": "تمرين الركل بلوح السباحة",
  "muscle": "Technique / التقنية",
  "equipment": "Kickboard / لوح"
 },
 {
  "id": "mza-77",
  "category": "swim",
  "en": "Pull buoy drill",
  "ar": "تمرين السحب بعوامة",
  "muscle": "Technique / التقنية",
  "equipment": "Pull buoy / عوامة"
 },
 {
  "id": "mza-78",
  "category": "swim",
  "en": "Easy backstroke",
  "ar": "سباحة الظهر بسهولة",
  "muscle": "Aerobic / التحمل الهوائي",
  "equipment": "Pool / مسبح"
 },
 {
  "id": "mza-79",
  "category": "swim",
  "en": "Breaststroke technique",
  "ar": "تقنية سباحة الصدر",
  "muscle": "Technique / التقنية",
  "equipment": "Pool / مسبح"
 },
 {
  "id": "mza-80",
  "category": "recovery",
  "en": "Easy walk",
  "ar": "المشي السهل",
  "muscle": "Recovery / الاستشفاء",
  "equipment": "None / بدون معدات"
 },
 {
  "id": "mza-81",
  "category": "recovery",
  "en": "Breathing relaxation",
  "ar": "استرخاء بالتنفس",
  "muscle": "Recovery / الاستشفاء",
  "equipment": "None / بدون معدات"
 },
 {
  "id": "mza-82",
  "category": "recovery",
  "en": "Rest day",
  "ar": "يوم راحة",
  "muscle": "Recovery / الاستشفاء",
  "equipment": "None / بدون معدات"
 },
 {
  "id": "mza-83",
  "category": "recovery",
  "en": "Gentle mobility flow",
  "ar": "سلسلة حركة خفيفة",
  "muscle": "Recovery / الاستشفاء",
  "equipment": "None / بدون معدات"
 }
];
// Original movement cues (technique only, no suggested dose or load).
const techniqueCues={
  "mza-1": [
    "Hold the dumbbell close to your chest. Lower between your hips and stand with your whole foot on the floor.",
    "أمسك الدمبل قريباً من صدرك. اخفض الوركين ثم قف مع إبقاء كامل القدم على الأرض."
  ],
  "mza-2": [
    "Sit down and back under control. Keep your knees in line with your toes as you stand.",
    "انزل بتحكّم إلى الأسفل والخلف. حافظ على اتجاه الركبتين مع أصابع القدمين عند الوقوف."
  ],
  "mza-5": [
    "Keep a soft bend in your knees. Push your hips back and keep the weight close as you lower it.",
    "اثنِ الركبتين قليلاً. ادفع الوركين إلى الخلف وأبقِ الوزن قريباً من جسمك عند خفضه."
  ],
  "mza-8": [
    "Place your whole lead foot on the step. Drive through it to stand, then lower with control.",
    "ضع كامل القدم الأمامية على الدرجة. ادفع بها للصعود ثم انزل بتحكّم."
  ],
  "mza-12": [
    "Rest your back foot on a stable bench. Lower under control and rise by pressing through your front foot.",
    "أرح القدم الخلفية على مقعد ثابت. انزل بتحكّم ثم اصعد بالضغط بالقدم الأمامية."
  ],
  "mza-13": [
    "Rise onto the balls of both feet. Pause briefly, then lower your heels under control.",
    "ارتفع على مقدّمة القدمين. اثبت لحظة ثم اخفض الكعبين بتحكّم."
  ],
  "mza-16": [
    "With feet flat and knees bent, lift your hips without arching your lower back. Lower slowly.",
    "مع تثبيت القدمين وثني الركبتين، ارفع الوركين دون تقويس أسفل الظهر. انزل ببطء."
  ],
  "mza-22": [
    "Keep your body in a straight line. Lower your chest between your hands, then press back up.",
    "حافظ على جسمك في خط مستقيم. اخفض صدرك بين يديك ثم ادفع للأعلى."
  ],
  "mza-28": [
    "Support your free hand on a stable bench. Pull your elbow back without turning your torso.",
    "اسند اليد الحرة على مقعد ثابت. اسحب المرفق إلى الخلف دون تدوير الجذع."
  ],
  "mza-36": [
    "Set your elbows under your shoulders. Keep your hips level and breathe normally throughout the hold.",
    "ضع المرفقين أسفل الكتفين. حافظ على استواء الوركين وتنفس بشكل طبيعي أثناء الثبات."
  ]
};
function technique(item,arabic=false){return Object.hasOwn(techniqueCues,item?.id)?techniqueCues[item.id][arabic?1:0]:'';}
// Common coaching shorthand is an index, not a new exercise or a prescription.
const aliases={
  'mza-2':['air squat','body weight squat','سكوات وزن الجسم'],
  'mza-3':['back squat','سكوات خلفي'],
  'mza-4':['سكوات أمامي'],
  'mza-5':['RDL','رفعة رومانية','ديدلفت روماني'],
  'mza-6':['dead lift','ديدلفت تقليدي'],
  'mza-7':['single leg RDL','SL RDL','رفعة رومانية بساق واحدة'],
  'mza-8':['stepup','box step up'],
  'mza-12':['BSS','rear foot elevated split squat','RFESS','سكوات بلغاري'],
  'mza-13':['standing heel raise','رفع السمانة واقفاً'],
  'mza-14':['seated heel raise','رفع السمانة جالساً'],
  'mza-16':['hip bridge','جسر الحوض'],
  'mza-20':['hamstring curl'],
  'mza-22':['pushup','press-up','ضغط أرضي'],
  'mza-26':['DB shoulder press','DB OHP','ضغط كتف بالدامبل'],
  'mza-31':['pullup','عقلة'],
  'mza-35':["farmer's walk",'حمل المزارع'],
  'mza-36':['front plank','بلانك أمامي'],
  'mza-37':['lateral plank','بلانك جانبي'],
  'mza-44':['easy aerobic run','جري مريح','جري خفيف'],
  'mza-45':['long distance run','الجري الطويل'],
  'mza-46':['tempo','تمبو'],
  'mza-47':['threshold reps','LT intervals','L.T. intervals','lactate threshold intervals','فترات عتبة اللاكتات'],
  'mza-48':['track intervals','track reps','فترات المضمار'],
  'mza-49':['hill reps','uphill repeats','تكرارات المرتفعات','تكرارات الصعود'],
  'mza-50':['running strides','تسارعات قصيرة'],
  'mza-51':['recovery jog','جري استشفائي'],
  'mza-52':['speed play','فارتليك'],
  'mza-54':['high knee drill','رفع الركبتين'],
  'mza-55':['askip','a skip','تمرين التخطي'],
  'mza-58':['posterior thigh stretch','إطالة خلف الفخذ'],
  'mza-63':['dynamic leg swings','مرجحة الساقين'],
  'mza-64':['T-spine rotation','دوران العمود الصدري'],
  'mza-65':['cat-camel','تمرين القطة والبقرة'],
  'mza-68':['calf foam rolling','أسطوانة السمانة'],
  'mza-70':['bike intervals','فترات الدراجة'],
  'mza-71':['long bike ride','ركوب طويل للدراجة'],
  'mza-74':['front crawl','زحف أمامي'],
  'mza-76':['kick board','لوح الركل'],
  'mza-82':['rest','يوم راحة كامل']
};
const normalize=value=>String(value??'').normalize('NFKD')
  .replace(/\p{M}/gu,'')
  .replace(/[\u0640\u200c\u200d]/g,'')
  .replace(/ى/g,'ي')
  .replace(/[٠-٩۰-۹]/g,d=>String(d.charCodeAt(0)%16))
  .toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
function search(query,category='all',items=catalog){
  const term=normalize(query);
  const selected=items.filter(x=>category==='all'||x.category===category);
  // Keep browse order for an empty query; punctuation alone should not return the catalog.
  if(!term)return String(query??'').trim()?[]:selected;
  const words=term.split(/\s+/);
  const contains=(fields)=>words.every(word=>fields.some(field=>field.includes(word)));
  return selected.map((item,index)=>{
    const names=[item.en,item.ar].map(normalize);
    const shorthand=(Object.hasOwn(aliases,item.id)?aliases[item.id]:[]).map(normalize);
    if(names.includes(term))return {item,index,score:0};
    if(shorthand.includes(term))return {item,index,score:1};
    if(contains(names))return {item,index,score:2};
    if(contains([...names,...shorthand]))return {item,index,score:3};
    const metadata=[item.muscle,item.equipment,...(categories[item.category]||[])].map(normalize);
    if(contains([...names,...shorthand,...metadata]))return {item,index,score:4};
    return null;
  }).filter(Boolean).sort((a,b)=>a.score-b.score||a.index-b.index).map(row=>row.item);
}
function format(item,values,arabic=false){const text=(en,ar)=>arabic?ar:en;const parts=[];for(const [key,en,ar,suffix] of [['sets','sets','مجموعات',''],['reps','reps','تكرارات',''],['weight','weight','الوزن',' kg'],['distance','distance','المسافة',' km'],['duration','duration','المدة',' min'],['pace','pace','الوتيرة',' /km'],['rest','rest','الراحة',' sec']]){const v=String(values[key]||'').trim();if(v)parts.push(text(en,ar)+': '+v+suffix);}return (arabic?item.ar:item.en)+(parts.length?' — '+parts.join(' · '):'')+(values.notes?.trim()?' — '+values.notes.trim():'');}
return {catalog,categories,sport,search,format,technique};
});
