import type { Motion } from '#lib/body/motions.ts';
import { STRUCTURES } from '#lib/body/structures.ts';
import type { JointMove } from './analysis.ts';

/**
 * Tầng nhỏ hơn cơ: các đầu, các phần. Cách chia và tên Latin theo Terminologia Anatomica 2 (FIPAT 2019).
 * Phần nào danh pháp không tách mà chỉ thấy khác nhau về chức năng thì đánh dấu `zone`.
 */
export type Head = {
	id: string; muscle: string; vi: string; en: string; la?: string;
	zone?: boolean;
	/** Làm gì, và bài kiểu nào ăn vào nó nhiều */
	act?: string; when?: string;
	/** Nghiên cứu đứng sau `when`; không có nghĩa là suy từ chỗ bám và hướng thớ */
	src?: keyof typeof STUDIES;
	parts: number[];
};
export const STUDIES = {
	brandao: { by: 'Brandão 2020', url: 'https://pubmed.ncbi.nlm.nih.gov/32149887/' },
	maeoArm: { by: 'Maeo 2022', url: 'https://pubmed.ncbi.nlm.nih.gov/35819335/' },
	maeoLeg: { by: 'Maeo 2021', url: 'https://pubmed.ncbi.nlm.nih.gov/33009197/' },
	bourne: { by: 'Bourne 2017', url: 'https://pubmed.ncbi.nlm.nih.gov/27660368/' },
	incline: { by: 'Rodríguez-Ridao 2020', url: 'https://pubmed.ncbi.nlm.nih.gov/33049982/' },
	glute: { by: 'Selkowitz 2016', url: 'https://pubmed.ncbi.nlm.nih.gov/27494053/' },
	lats: { by: 'Paton và Brown 1995', url: 'https://pubmed.ncbi.nlm.nih.gov/7498076/' },
	kubo: { by: 'Kubo 2019', url: 'https://pubmed.ncbi.nlm.nih.gov/31230110/' },
	calf: { by: 'Kinoshita 2023', url: 'https://doi.org/10.3389/fphys.2023.1272106' }
} as const;

type Note = Omit<Head, 'muscle' | 'vi' | 'en' | 'parts'>;
/** Theo tên tiếng Anh của mảnh trên hình 3D */
const NOTES: Record<string, Note> = {
	'Pectoralis major, clavicular head': { id: 'nguc-tren', la: 'Pars clavicularis', act: 'Bám từ xương đòn, thớ chạy chéo xuống. Đưa tay ra trước và lên cao.', when: 'Đẩy hoặc ép trên ghế dốc lên, khoảng 30°. Dốc quá 45° thì vai trước gánh thay.', src: 'incline' },
	'Pectoralis major, sternocostal head': { id: 'nguc-giua', la: 'Pars sternocostalis', act: 'Phần lớn nhất của ngực, thớ gần như nằm ngang. Khép tay vào giữa.', when: 'Đẩy ngang, hít đất, ép ngực ngang vai.', src: 'incline' },
	'Pectoralis major, abdominal part': { id: 'nguc-duoi', la: 'Pars abdominalis', act: 'Dải thớ thấp nhất, bám vào bao cơ thẳng bụng. Nhỏ, và không phải ai cũng thấy rõ.', when: 'Các bài ép tay xuống dưới: xà kép, đẩy ghế dốc xuống.' },
	'Biceps brachii, long head': { id: 'nhi-dau-dai', la: 'Caput longum', act: 'Nằm phía ngoài, vòng qua chỏm vai. Tạo phần nhô cao khi gồng.', when: 'Cuốn tay với cánh tay đưa ra sau thân, như nằm ghế dốc: đầu này được kéo dài.' },
	'Biceps brachii, short head': { id: 'nhi-dau-ngan', la: 'Caput breve', act: 'Nằm phía trong, bám mỏm quạ. Tạo bề ngang mặt trước cánh tay.', when: 'Cuốn tay với cánh tay đưa ra trước, như tì ghế Scott: đầu dài bị chùng nên đầu ngắn gánh nhiều hơn.' },
	'Triceps brachii, long head': { id: 'tam-dau-dai', la: 'Caput longum', act: 'Đầu duy nhất đi qua cả vai. Nằm phía trong và sau, chiếm phần lớn khối tay sau.', when: 'Duỗi khuỷu đơn thuần, mạnh nhất khi tay giơ qua đầu. Chỉ đẩy ngực thì nó lớn ít hơn hẳn.', src: 'maeoArm' },
	'Triceps brachii, lateral head': { id: 'tam-dau-ngoai', la: 'Caput laterale', act: 'Nằm phía ngoài, tạo hình móng ngựa. Chỉ duỗi khuỷu.', when: 'Các bài đẩy nhiều khớp: đẩy ngực, đẩy vai, xà kép.', src: 'brandao' },
	'Triceps brachii, medial head': { id: 'tam-dau-trong', la: 'Caput mediale', act: 'Nằm sâu dưới hai đầu kia. Chỉ duỗi khuỷu.', when: 'Bài đẩy hay bài duỗi khuỷu đều ăn vào nó như nhau.', src: 'brandao' },
	'Anconeus': { id: 'co-khuyu', la: 'Musculus anconeus', act: 'Cơ nhỏ sau khuỷu, giúp duỗi và giữ vững khớp. Là một cơ riêng, xếp cạnh tam đầu vì cùng việc.' },
	'Latissimus dorsi, upper fibres': { id: 'xo-tren', zone: true, act: 'Thớ từ đốt sống ngực, chạy gần ngang.', when: 'Bài chèo hay bài kéo xô đều ăn vào đây. Chưa có bằng chứng tách riêng được phần này.' },
	'Latissimus dorsi, lower fibres': { id: 'xo-duoi', zone: true, act: 'Thớ từ thắt lưng và mào chậu, chạy gần dọc.', when: 'Kéo tay từ trên cao, dang rộng, xuống sát thân: hít xà, kéo xô.', src: 'lats' },
	'Middle trapezius': { id: 'thang-ngang', la: 'Pars transversa', act: 'Thớ nằm ngang, khép hai bả vai.', when: 'Chèo tạ, ép bả vai khi tay ngang vai trở xuống.' },
	'Lower trapezius': { id: 'thang-duoi', la: 'Pars ascendens', act: 'Thớ chạy chéo lên, kéo bả vai xuống và xoay nó khi giơ tay.', when: 'Các bài có tay giơ quá đầu: kéo xô, hít xà, giơ tay chữ Y.' },
	'Longissimus': { id: 'dai-lung', la: 'Musculi longissimi', act: 'Cột cơ ở giữa, dài nhất. Duỗi thẳng lưng.' },
	'Iliocostalis': { id: 'chau-suon', la: 'Musculi iliocostales', act: 'Cột cơ ngoài cùng, bám vào xương sườn. Duỗi và nghiêng thân.' },
	'Semispinalis capitis': { id: 'ban-gai-dau', la: 'Musculus semispinalis capitis', act: 'Ngửa đầu. Theo danh pháp thuộc nhóm ngang gai, xếp ở đây vì cùng giữ thẳng cột sống.' },
	'Gluteus maximus, upper fibres': { id: 'mong-lon-tren', zone: true, act: 'Nằm trên trục khớp hông nên còn dạng và xoay ngoài đùi.', when: 'Bài có dạng hoặc xoay ngoài hông, như đá chân sang bên, đi ngang với dây. Bài duỗi hông vẫn ăn đủ.', src: 'glute' },
	'Gluteus maximus, lower fibres': { id: 'mong-lon-duoi', zone: true, act: 'Thớ dốc hơn, chuyên duỗi hông.', when: 'Bài duỗi hông: squat, đẩy hông, kéo tạ. Bài dạng hông ăn vào đây ít hơn.', src: 'glute' },
	'Gluteus medius': { id: 'mong-nho-nong', la: 'Musculus gluteus medius', act: 'Hình quạt ở bên hông, giữ khung chậu ngang khi đứng một chân.' },
	'Gluteus minimus': { id: 'mong-be', la: 'Musculus gluteus minimus', act: 'Nằm sâu dưới mông nhỡ, làm cùng việc.' },
	'Biceps femoris, long head': { id: 'nhi-dau-dui-dai', la: 'Caput longum', act: 'Đi qua cả hông và gối: duỗi hông, gập gối.', when: 'Gập hông như kéo tạ kiểu Romania, duỗi lưng. Với máy cuốn chân, ngồi tốt hơn nằm.', src: 'bourne' },
	'Biceps femoris, short head': { id: 'nhi-dau-dui-ngan', la: 'Caput breve', act: 'Chỉ đi qua gối, nên chỉ gập gối.', when: 'Cuốn chân, ngồi hay nằm như nhau. Bài gập hông không động tới nó.', src: 'maeoLeg' },
	'Semitendinosus': { id: 'ban-gan-rieng', la: 'Musculus semitendinosus', act: 'Phía trong đùi sau, phần dưới là gân dài.', when: 'Cuốn chân, nhất là khi ngồi. Bài gập hông cũng làm nó to lên.', src: 'maeoLeg' },
	'Semimembranosus': { id: 'ban-mang', la: 'Musculus semimembranosus', act: 'Nằm dưới bán gân, phía trong đùi sau.', when: 'Gập hông, và cuốn chân khi ngồi.', src: 'maeoLeg' },
	'Adductor magnus': { id: 'khep-lon', la: 'Musculus adductor magnus', act: 'Lớn nhất nhóm. Phần sau bám ụ ngồi nên duỗi hông như đùi sau.', when: 'Squat sâu, và mọi bài khép đùi.', src: 'kubo' },
	'Adductor longus': { id: 'khep-dai', la: 'Musculus adductor longus', act: 'Sợi gân nổi ở bẹn. Khép và phụ gập hông.', when: 'Các bài khép đùi.' },
	'Pectineus': { id: 'luoc', la: 'Musculus pectineus', act: 'Trên cùng, gần bẹn. Khép và gập hông.', when: 'Các bài khép đùi.' },
	'Adductor brevis': { id: 'khep-ngan', la: 'Musculus adductor brevis', act: 'Nằm sau cơ khép dài và cơ lược. Khép và phụ gập hông.', when: 'Các bài khép đùi.' },
	'Flexor digitorum superficialis': { id: 'gap-ngon-nong', la: 'Musculus flexor digitorum superficialis', act: 'Gập đốt giữa của bốn ngón. Mạnh khi giữ vật nặng trong lòng ngón.' },
	'Flexor digitorum profundus': { id: 'gap-ngon-sau', la: 'Musculus flexor digitorum profundus', act: 'Cơ duy nhất gập được đốt cuối của bốn ngón. Làm việc nhiều khi bám bằng đầu ngón như leo núi.' },
	'Flexor pollicis longus': { id: 'gap-ngon-cai', la: 'Musculus flexor pollicis longus', act: 'Gập đốt cuối ngón cái, khoá tay quanh thanh đòn.' },
	'Extensor carpi radialis longus': { id: 'duoi-quay-dai', la: 'Musculus extensor carpi radialis longus', act: 'Duỗi cổ tay và nghiêng về phía ngón cái.' },
	'Extensor carpi radialis brevis': { id: 'duoi-quay-ngan', la: 'Musculus extensor carpi radialis brevis', act: 'Duỗi cổ tay. Gân của nó ở khuỷu ngoài là chỗ hay đau nhất trong chứng khuỷu tay quần vợt.' },
	'Longus colli': { id: 'dai-co', la: 'Musculus longus colli', act: 'Chạy sát mặt trước thân đốt sống, giữ cổ thẳng.' },
	'Longus capitis': { id: 'dai-dau', la: 'Musculus longus capitis', act: 'Gập đầu trên cổ, là động tác gật nhẹ và thu cằm.' },
	'Rectus capitis posterior major': { id: 'thang-dau-lon', la: 'Musculus rectus capitis posterior major', act: 'Ngửa đầu và xoay đầu về cùng bên.' },
	'Rectus capitis posterior minor': { id: 'thang-dau-be', la: 'Musculus rectus capitis posterior minor', act: 'Ngửa đầu nhẹ.' },
	'Obliquus capitis inferior': { id: 'cheo-dau-duoi', la: 'Musculus obliquus capitis inferior', act: 'Xoay đốt C1 quanh C2, tức là xoay đầu.' },
	'Obliquus capitis superior': { id: 'cheo-dau-tren', la: 'Musculus obliquus capitis superior', act: 'Ngửa đầu và nghiêng sang bên.' },
	'Anterior cruciate ligament (ACL)': { id: 'acl', la: 'Ligamentum cruciatum anterius', act: 'Giữ xương chày không trượt ra trước và không xoay quá mức. Hay đứt khi đổi hướng hoặc tiếp đất với gối chụm vào trong.' },
	'Posterior cruciate ligament (PCL)': { id: 'pcl', la: 'Ligamentum cruciatum posterius', act: 'Giữ xương chày không trượt ra sau. Dày và khoẻ hơn dây chéo trước.' },
	'Medial collateral ligament (MCL)': { id: 'mcl', la: 'Ligamentum collaterale tibiale', act: 'Dải dẹt ở mặt trong gối, chống gối gập vào trong.' },
	'Lateral collateral ligament (LCL)': { id: 'lcl', la: 'Ligamentum collaterale fibulare', act: 'Sợi tròn ở mặt ngoài gối, xuống chỏm xương mác. Chống gối bẻ ra ngoài.' },
	'Medial meniscus': { id: 'chem-trong', la: 'Meniscus medialis', act: 'Hình chữ C mở rộng, dính vào dây chằng bên trong nên ít di động và hay rách hơn.' },
	'Lateral meniscus': { id: 'chem-ngoai', la: 'Meniscus lateralis', act: 'Gần tròn, di động hơn sụn chêm trong.' },
	'Glenoid labrum': { id: 'sun-vien', la: 'Labrum glenoidale', act: 'Vòng sụn quanh ổ chảo, làm ổ khớp sâu thêm. Đầu dài cơ nhị đầu bám vào đỉnh của nó.' },
	'Acromioclavicular ligament': { id: 'cung-don', la: 'Ligamentum acromioclaviculare', act: 'Nối xương đòn với mỏm cùng. Hay bị thương khi ngã đập vai.' },
	'Coracoclavicular ligament': { id: 'qua-don', la: 'Ligamentum coracoclaviculare', act: 'Treo xương bả vai vào xương đòn, giữ hai xương không tách nhau theo chiều dọc.' },
	'Coracoacromial ligament': { id: 'cung-qua', la: 'Ligamentum coracoacromiale', act: 'Mái che phía trên chỏm vai. Gân cơ trên gai chạy ngay bên dưới.' },
	'Gracilis': { id: 'thon', la: 'Musculus gracilis', act: 'Mảnh và dài, là cơ khép duy nhất đi qua gối.', when: 'Các bài khép đùi.' },
	'Gastrocnemius, medial head': { id: 'bung-chan-trong', la: 'Caput mediale', act: 'Đầu to hơn, xuống thấp hơn ở mặt trong.', when: 'Nhón gót với gối thẳng. Hai đầu cùng lớn lên, chưa có cách tách chắc chắn.', src: 'calf' },
	'Gastrocnemius, lateral head': { id: 'bung-chan-ngoai', la: 'Caput laterale', act: 'Đầu ngắn hơn, ở mặt ngoài.', when: 'Nhón gót với gối thẳng.', src: 'calf' },
	'Psoas major': { id: 'that-lung-lon', la: 'Musculus psoas major', act: 'Từ đốt sống thắt lưng, gập hông và giữ lưng.' },
	'Iliacus': { id: 'co-chau', la: 'Musculus iliacus', act: 'Từ lòng xương chậu, gập hông.' }
};
const SKIP = new Set(['Patellar tendon', 'Linea alba']);

const all = new Map<string, Head>();
STRUCTURES.forEach((s, i) => {
	if (!s.def || !s.en || SKIP.has(s.en)) return;
	const key = `${s.id}|${s.en}`, old = all.get(key);
	if (old) old.parts.push(i);
	else all.set(key, { ...(NOTES[s.en] ?? { id: `${s.id}-${all.size}` }), muscle: s.id, vi: s.vi, en: s.en, parts: [i] });
});
/** Chỉ kể cơ có từ hai phần trở lên */
export const HEADS = [...all.values()].filter((h, _, a) => a.some((x) => x !== h && x.muscle === h.muscle));
export const HEAD = new Map(HEADS.map((h) => [h.id, h]));
/** Tên ngắn: bỏ tên cơ đứng trước dấu phẩy */
export const shortName = (h: Head) => { const t = h.vi.includes(',') ? h.vi.slice(h.vi.indexOf(',') + 1).trim() : h.vi; return t[0].toUpperCase() + t.slice(1); };
export const headsOf = (muscle: string) => HEADS.filter((h) => h.muscle === muscle);

/** Cơ tách riêng trong danh sách nhưng thực ra là các phần của một khối, hoặc cùng làm một việc */
export type Family = { vi: string; members: string[]; note: string };
export const FAMILIES: Family[] = [
	{ vi: 'Cơ thành bụng', members: ['thang-bung', 'cheo-ngoai', 'cheo-trong', 'ngang-bung'], note: 'Cơ thẳng bụng ở phía trước, hai lớp cơ chéo ở hai bên sườn, cơ ngang bụng sâu nhất quấn như đai. “Bụng trên” và “bụng dưới” là hai đoạn của cùng một cơ thẳng bụng. Cơ gian sườn nằm giữa các xương sườn, lo việc thở, không thuộc thành bụng.' },
	{ vi: 'Cơ delta', members: ['delta-truoc', 'delta-giua', 'delta-sau'], note: 'Một cơ, ba phần: đòn, mỏm cùng, gai vai.' },
	{ vi: 'Cơ thang', members: ['thang-tren', 'thang-giua'], note: 'Một cơ, ba phần: trên, giữa, dưới.' },
	{ vi: 'Chóp xoay', members: ['tren-gai', 'duoi-gai', 'tron-be', 'duoi-vai'], note: 'Bốn cơ nhỏ giữ chỏm xương cánh tay trong ổ khớp.' },
	{ vi: 'Tứ đầu đùi', members: ['thang-dui', 'rong-ngoai', 'rong-trong', 'rong-giua'], note: 'Bốn đầu cùng duỗi gối. Riêng cơ thẳng đùi còn gập hông, nên squat hầu như không làm nó to lên, phải thêm bài đá đùi trước.' },
	{ vi: 'Tam đầu cẳng chân', members: ['bung-chan', 'dep'], note: 'Bụng chân cần gối thẳng khi nhón gót. Cơ dép làm việc cả khi gối gập.' }
];
export const familyOf = (muscle: string) => FAMILIES.find((f) => f.members.includes(muscle));

/** Hệ số 0–1 cho từng đầu cơ, suy từ góc khớp ở pha gắng sức. Null: các đầu làm việc như nhau. */
export function headShare(muscle: string, m: Motion, moves: JointMove[]): Record<string, number> | null {
	const A = m.frames[0].p, B = m.frames[1].p, has = (id: string) => moves.find((x) => x.action.id === id), deg = (id: string) => { const x = has(id); return x ? Math.abs(x.to - x.from) : 0; };
	/** Bên chuyển động nhiều hơn, với bài tập một bên */
	const side = (k: 'elbow' | 'elev' | 'knee' | 'hip') => (Math.abs(B.R[k] - A.R[k]) > Math.abs(B.L[k] - A.L[k]) ? 'R' : 'L');
	switch (muscle) {
		case 'tam-dau': {
			if (!has('khuyu-duoi')) return null;
			const s = side('elbow'), a = A[s], b = B[s], arm = Math.abs(b.elev - a.elev) > 30 || Math.abs(b.plane - a.plane) > 40;
			if (arm) return { 'tam-dau-dai': 0.5, 'tam-dau-ngoai': 1, 'tam-dau-trong': 1, 'co-khuyu': 0.6 };
			return (a.elev + b.elev) / 2 > 110 ? { 'tam-dau-dai': 1, 'tam-dau-ngoai': 0.75, 'tam-dau-trong': 0.95, 'co-khuyu': 0.6 } : { 'tam-dau-dai': 0.95, 'tam-dau-ngoai': 0.75, 'tam-dau-trong': 0.95, 'co-khuyu': 0.6 };
		}
		case 'nhi-dau': {
			if (!has('khuyu-gap')) return null;
			const s = side('elbow'), a = A[s], b = B[s], elev = (a.elev * (a.plane > 60 ? 0 : 1) + b.elev * (b.plane > 60 ? 0 : 1)) / 2;
			if (Math.abs(b.elev - a.elev) > 45) return null;
			return elev < -8 ? { 'nhi-dau-dai': 1, 'nhi-dau-ngan': 0.75 } : elev > 30 ? { 'nhi-dau-dai': 0.75, 'nhi-dau-ngan': 1 } : null;
		}
		case 'nguc-lon': {
			const s = side('elev'), top = Math.max(A[s].elev, B[s].elev), low = B[s].elev;
			if (has('vai-duoi') && top > 120) return { 'nguc-tren': 0.5, 'nguc-giua': 1, 'nguc-duoi': 0.8 };
			if (low >= 102) return { 'nguc-tren': 1, 'nguc-giua': 0.7, 'nguc-duoi': 0.35 };
			return low < 76 ? { 'nguc-tren': 0.5, 'nguc-giua': 1, 'nguc-duoi': 1 } : { 'nguc-tren': 0.7, 'nguc-giua': 1, 'nguc-duoi': 0.7 };
		}
		case 'lung-rong': return has('vai-khep') ? { 'xo-tren': 0.75, 'xo-duoi': 1 } : null;
		case 'thang-giua': return Math.max(A.L.elev, B.L.elev, A.R.elev, B.R.elev) > 110 ? { 'thang-ngang': 0.75, 'thang-duoi': 1 } : { 'thang-ngang': 1, 'thang-duoi': 0.65 };
		case 'mong-lon': return deg('hong-duoi') >= 25 ? null : has('hong-dang') || has('hong-xoay') ? { 'mong-lon-tren': 1, 'mong-lon-duoi': 0.5 } : null;
		case 'nhi-dau-dui': case 'ban-gan': {
			const curl = deg('goi-gap'), hinge = deg('hong-duoi');
			if (curl > 40 && curl > hinge) return A[side('knee')].hip > 55
				? { 'nhi-dau-dui-dai': 1, 'nhi-dau-dui-ngan': 1, 'ban-gan-rieng': 1, 'ban-mang': 1 }
				: { 'nhi-dau-dui-dai': 0.75, 'nhi-dau-dui-ngan': 1, 'ban-gan-rieng': 1, 'ban-mang': 0.75 };
			if (hinge > 25 && deg('goi-duoi') < hinge * 0.6) return { 'nhi-dau-dui-dai': 1, 'nhi-dau-dui-ngan': 0.15, 'ban-gan-rieng': 1, 'ban-mang': 1 };
			return hinge > 25 ? { 'nhi-dau-dui-dai': 0.6, 'nhi-dau-dui-ngan': 0.15, 'ban-gan-rieng': 0.6, 'ban-mang': 0.6 } : null;
		}
		case 'khep': return !has('hong-khep') && has('hong-duoi') ? { 'khep-lon': 1, 'khep-dai': 0.35, luoc: 0.3, thon: 0.3 } : null;
	}
	return null;
}
