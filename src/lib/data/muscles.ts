import type { Motion } from '#lib/body/motions.ts';
import { jointMoves } from './analysis.ts';
import { headShare, headsOf, HEAD as HEADS_BY_ID, type Head } from './heads.ts';
import { STRUCTURES } from '#lib/body/structures.ts';

/** Nhóm cơ theo free-exercise-db */
export const GROUPS = {
	chest: 'Ngực', shoulders: 'Vai', triceps: 'Tay sau', biceps: 'Tay trước', forearms: 'Cẳng tay',
	lats: 'Xô', 'middle back': 'Lưng giữa', traps: 'Cầu vai', 'lower back': 'Lưng dưới', neck: 'Cổ',
	abdominals: 'Bụng', glutes: 'Mông', quadriceps: 'Đùi trước', hamstrings: 'Đùi sau',
	adductors: 'Đùi trong', abductors: 'Dạng hông', calves: 'Bắp chân'
} as const;
export type Group = keyof typeof GROUPS;
export const GROUPS_EN: Record<Group, string> = {
	chest: 'Chest', shoulders: 'Shoulders', triceps: 'Triceps', biceps: 'Biceps', forearms: 'Forearms', lats: 'Lats', 'middle back': 'Middle back', traps: 'Traps', 'lower back': 'Lower back', neck: 'Neck', abdominals: 'Abs', glutes: 'Glutes', quadriceps: 'Quads', hamstrings: 'Hamstrings', adductors: 'Inner thighs', abductors: 'Hip abductors', calves: 'Calves'
};
export const GROUP_IDS = Object.keys(GROUPS) as Group[];

export type Muscle = {
	id: string; vi: string; en: string; la: string; group: Group | null;
	/** Bám từ, bám tới, tác dụng */
	o: string; i: string; act: string;
	/** Không phải cơ: dây chằng, sụn, gân. Không tự co, nên không có bài tập riêng. */
	tie?: true;
};
const m = (id: string, vi: string, en: string, la: string, group: Group | null, o: string, i: string, act: string): Muscle => ({ id, vi, en, la, group, o, i, act });

const tie = (...a: [string, string, string, string, string, string, string]): Muscle => ({ ...m(a[0], a[1], a[2], a[3], null, a[4], a[5], a[6]), tie: true });

export const MUSCLES: Muscle[] = [
	m('nguc-lon', 'Cơ ngực lớn', 'Pectoralis major', 'Pectoralis major', 'chest', 'Xương đòn, xương ức, sụn sườn 1–6', 'Mào củ lớn xương cánh tay', 'Khép và đưa cánh tay ngang ra trước, xoay trong. Cơ chính của mọi động tác đẩy ngang.'),
	m('nguc-be', 'Cơ ngực bé', 'Pectoralis minor', 'Pectoralis minor', 'chest', 'Xương sườn 3–5', 'Mỏm quạ xương bả vai', 'Kéo xương bả vai ra trước và xuống dưới.'),
	m('rang-truoc', 'Cơ răng trước', 'Serratus anterior', 'Serratus anterior', 'chest', 'Mặt ngoài xương sườn 1–8', 'Bờ trong xương bả vai', 'Ép bả vai sát lồng ngực và đưa ra trước, giúp giơ tay qua đầu.'),
	m('delta-truoc', 'Cơ delta trước', 'Anterior deltoid', 'Deltoideus, pars clavicularis', 'shoulders', 'Phần ngoài xương đòn', 'Lồi củ delta xương cánh tay', 'Đưa tay ra trước, xoay trong cánh tay.'),
	m('delta-giua', 'Cơ delta giữa', 'Lateral deltoid', 'Deltoideus, pars acromialis', 'shoulders', 'Mỏm cùng vai', 'Lồi củ delta xương cánh tay', 'Dạng cánh tay sang ngang, tạo bề rộng vai.'),
	m('delta-sau', 'Cơ delta sau', 'Posterior deltoid', 'Deltoideus, pars spinalis', 'shoulders', 'Gai xương bả vai', 'Lồi củ delta xương cánh tay', 'Đưa tay ra sau, dạng ngang, xoay ngoài.'),
	m('tren-gai', 'Cơ trên gai', 'Supraspinatus', 'Supraspinatus', 'shoulders', 'Hố trên gai xương bả vai', 'Củ lớn xương cánh tay', 'Khởi động dạng cánh tay và giữ chỏm xương trong ổ khớp. Thuộc chóp xoay.'),
	m('duoi-gai', 'Cơ dưới gai', 'Infraspinatus', 'Infraspinatus', 'shoulders', 'Hố dưới gai xương bả vai', 'Củ lớn xương cánh tay', 'Xoay ngoài cánh tay. Thuộc chóp xoay.'),
	m('tron-be', 'Cơ tròn bé', 'Teres minor', 'Teres minor', 'shoulders', 'Bờ ngoài xương bả vai', 'Củ lớn xương cánh tay', 'Xoay ngoài cánh tay. Thuộc chóp xoay.'),
	m('duoi-vai', 'Cơ dưới vai', 'Subscapularis', 'Subscapularis', 'shoulders', 'Mặt trước xương bả vai', 'Củ bé xương cánh tay', 'Xoay trong cánh tay, giữ vững khớp vai phía trước. Thuộc chóp xoay.'),
	m('qua-canh-tay', 'Cơ quạ cánh tay', 'Coracobrachialis', 'Coracobrachialis', 'shoulders', 'Mỏm quạ', 'Mặt trong giữa xương cánh tay', 'Gập và khép cánh tay.'),
	m('nhi-dau', 'Cơ nhị đầu cánh tay', 'Biceps', 'Biceps brachii', 'biceps', 'Mỏm quạ và củ trên ổ chảo xương bả vai', 'Lồi củ xương quay', 'Gập khuỷu và ngửa cẳng tay. Mạnh nhất khi lòng bàn tay ngửa.'),
	m('canh-tay', 'Cơ cánh tay', 'Brachialis', 'Brachialis', 'biceps', 'Nửa dưới mặt trước xương cánh tay', 'Lồi củ xương trụ', 'Gập khuỷu ở mọi tư thế bàn tay.'),
	m('tam-dau', 'Cơ tam đầu cánh tay', 'Triceps', 'Triceps brachii', 'triceps', 'Củ dưới ổ chảo và mặt sau xương cánh tay', 'Mỏm khuỷu xương trụ', 'Duỗi khuỷu. Đầu dài còn giúp duỗi cánh tay ra sau.'),
	m('canh-tay-quay', 'Cơ cánh tay quay', 'Brachioradialis', 'Brachioradialis', 'forearms', 'Mào trên lồi cầu ngoài xương cánh tay', 'Mỏm trâm xương quay', 'Gập khuỷu, mạnh nhất khi bàn tay ở tư thế trung tính.'),
	m('gap-co-tay', 'Nhóm gập cổ tay', 'Wrist flexors', 'Flexores carpi', 'forearms', 'Mỏm trên lồi cầu trong xương cánh tay', 'Nền xương bàn tay, cân gan tay', 'Gập cổ tay về phía lòng bàn tay.'),
	m('gap-ngon-tay', 'Nhóm gập ngón tay', 'Finger flexors', 'Flexores digitorum', 'forearms', 'Lồi cầu trong, xương trụ, xương quay', 'Đốt giữa và đốt xa các ngón', 'Gập ngón tay, quyết định lực nắm.'),
	m('duoi-co-tay', 'Nhóm duỗi cổ tay và ngón', 'Wrist and finger extensors', 'Extensores carpi et digitorum', 'forearms', 'Mỏm trên lồi cầu ngoài xương cánh tay', 'Nền xương bàn tay và lưng ngón tay', 'Duỗi cổ tay và ngón tay, giữ cổ tay thẳng khi nắm tạ.'),
	m('sap-ngua', 'Nhóm sấp và ngửa cẳng tay', 'Pronators and supinator', 'Pronatores et supinator', 'forearms', 'Lồi cầu xương cánh tay, xương trụ', 'Thân xương quay', 'Xoay cẳng tay sấp hoặc ngửa.'),
	m('lung-rong', 'Cơ lưng rộng (cơ xô)', 'Latissimus dorsi (lats)', 'Latissimus dorsi', 'lats', 'Mỏm gai T7–L5, mào chậu, cân ngực thắt lưng', 'Rãnh gian củ xương cánh tay', 'Kéo cánh tay xuống và ra sau. Cơ chính của hít xà và kéo xô.'),
	m('tron-lon', 'Cơ tròn lớn', 'Teres major', 'Teres major', 'lats', 'Góc dưới xương bả vai', 'Mào củ bé xương cánh tay', 'Khép, duỗi và xoay trong cánh tay, phụ cho cơ xô.'),
	m('tram', 'Cơ trám', 'Rhomboids', 'Rhomboidei', 'middle back', 'Mỏm gai C7–T5', 'Bờ trong xương bả vai', 'Khép hai bả vai lại gần nhau.'),
	m('thang-giua', 'Cơ thang giữa và dưới', 'Middle and lower trapezius', 'Trapezius, pars transversa et ascendens', 'middle back', 'Mỏm gai C7–T12', 'Mỏm cùng vai, gai xương bả vai', 'Khép và hạ bả vai, xoay bả vai lên khi giơ tay.'),
	m('thang-tren', 'Cơ thang trên', 'Upper trapezius', 'Trapezius, pars descendens', 'traps', 'Xương chẩm, dây chằng gáy', 'Phần ngoài xương đòn', 'Nâng vai, nghiêng và ngửa đầu.'),
	m('nang-vai', 'Cơ nâng vai', 'Levator scapulae', 'Levator scapulae', 'traps', 'Mỏm ngang C1–C4', 'Góc trên xương bả vai', 'Nâng xương bả vai. Hay mỏi khi ngồi máy tính lâu.'),
	m('dung-song', 'Nhóm cơ dựng sống', 'Erector spinae', 'Erector spinae', 'lower back', 'Xương cùng, mào chậu, mỏm gai thắt lưng', 'Xương sườn, đốt sống, xương sọ', 'Duỗi và giữ thẳng cột sống khi gập hông, nâng tạ.'),
	m('nhieu-chan', 'Cơ nhiều chân gai', 'Multifidus', 'Multifidus', 'lower back', 'Xương cùng, mỏm ngang đốt sống', 'Mỏm gai cách 2–4 đốt phía trên', 'Giữ vững từng đốt sống.'),
	m('vuong-that-lung', 'Cơ vuông thắt lưng', 'Quadratus lumborum', 'Quadratus lumborum', 'lower back', 'Mào chậu', 'Xương sườn 12, mỏm ngang thắt lưng', 'Nghiêng thân sang bên, giữ khung chậu khi đi.'),
	m('thang-bung', 'Cơ thẳng bụng', 'Rectus abdominis (abs)', 'Rectus abdominis', 'abdominals', 'Xương mu', 'Sụn sườn 5–7, mỏm mũi kiếm', 'Gập thân, kéo xương sườn về phía xương chậu.'),
	m('cheo-ngoai', 'Cơ chéo bụng ngoài', 'External oblique', 'Obliquus externus abdominis', 'abdominals', 'Xương sườn 5–12', 'Mào chậu, đường trắng', 'Xoay thân sang bên đối diện, nghiêng thân.'),
	m('cheo-trong', 'Cơ chéo bụng trong', 'Internal oblique', 'Obliquus internus abdominis', 'abdominals', 'Mào chậu, cân ngực thắt lưng', 'Xương sườn 10–12, đường trắng', 'Xoay thân sang cùng bên, nghiêng thân.'),
	m('ngang-bung', 'Cơ ngang bụng', 'Transversus abdominis', 'Transversus abdominis', 'abdominals', 'Sụn sườn 7–12, mào chậu', 'Đường trắng, xương mu', 'Siết bụng như một chiếc đai, giữ vững thắt lưng.'),
	m('uc-don-chum', 'Cơ ức đòn chũm', 'Sternocleidomastoid', 'Sternocleidomastoideus', 'neck', 'Cán xương ức, xương đòn', 'Mỏm chũm xương thái dương', 'Gập cổ, xoay đầu sang bên đối diện.'),
	m('bac-thang', 'Nhóm cơ bậc thang', 'Scalenes', 'Scaleni', 'neck', 'Mỏm ngang đốt sống cổ', 'Xương sườn 1–2', 'Nghiêng cổ, nâng sườn khi hít sâu.'),
	m('duoi-mong', 'Nhóm cơ dưới móng', 'Infrahyoid muscles', 'Musculi infrahyoidei', null, 'Xương ức, xương bả vai', 'Xương móng, sụn giáp', 'Hạ xương móng và thanh quản khi nuốt, khi nói.'),
	m('goi', 'Cơ gối đầu và cổ', 'Splenius', 'Splenius', 'neck', 'Mỏm gai C7–T6', 'Mỏm chũm, xương chẩm, C1–C3', 'Ngửa và xoay đầu.'),
	m('gap-co-sau', 'Nhóm gập cổ sâu', 'Deep neck flexors', 'Longus colli et longus capitis', 'neck', 'Thân và mỏm ngang đốt sống C3–T3', 'Đốt C1–C4, nền xương chẩm', 'Gập cằm về cổ và giữ cổ thẳng. Tập bằng cách thu cằm nhẹ, không cần tạ.'),
	m('duoi-cham', 'Nhóm cơ dưới chẩm', 'Suboccipital muscles', 'Musculi suboccipitales', 'neck', 'Đốt cổ C1 và C2', 'Xương chẩm, mỏm ngang C1', 'Bốn cơ nhỏ dưới gáy, chỉnh tinh đầu khi ngửa và xoay. Hay mỏi khi đưa đầu ra trước lâu.'),
	m('mong-lon', 'Cơ mông lớn', 'Gluteus maximus', 'Gluteus maximus', 'glutes', 'Xương chậu, xương cùng, xương cụt', 'Dải chậu chày, lồi củ mông xương đùi', 'Duỗi hông mạnh nhất cơ thể: đứng dậy, leo dốc, bật nhảy.'),
	m('mong-nho', 'Cơ mông nhỡ và mông bé', 'Gluteus medius and minimus', 'Gluteus medius et minimus', 'abductors', 'Mặt ngoài cánh chậu', 'Mấu chuyển lớn xương đùi', 'Dạng hông, giữ khung chậu ngang khi đứng một chân.'),
	m('cang-mac-dui', 'Cơ căng mạc đùi', 'Tensor fasciae latae', 'Tensor fasciae latae', 'abductors', 'Gai chậu trước trên', 'Dải chậu chày', 'Gập, dạng hông và căng dải chậu chày.'),
	m('dai-chau-chay', 'Dải chậu chày', 'Iliotibial band', 'Tractus iliotibialis', null, 'Cơ mông lớn, cơ căng mạc đùi', 'Lồi cầu ngoài xương chày', 'Dải cân giữ vững mặt ngoài gối, không tự co được.'),
	m('xoay-hong', 'Nhóm xoay ngoài hông', 'Deep hip rotators', 'Rotatores externi coxae', 'glutes', 'Xương cùng, xương ngồi, màng bịt', 'Vùng mấu chuyển lớn xương đùi', 'Xoay ngoài đùi, giữ chỏm xương đùi trong ổ cối.'),
	m('that-lung-chau', 'Cơ thắt lưng chậu', 'Hip flexors (iliopsoas)', 'Iliopsoas', null, 'Thân đốt sống T12–L5, hố chậu', 'Mấu chuyển bé xương đùi', 'Gập hông mạnh nhất: nâng đùi, chạy, gập bụng toàn phần.'),
	m('thang-dui', 'Cơ thẳng đùi', 'Rectus femoris', 'Rectus femoris', 'quadriceps', 'Gai chậu trước dưới', 'Xương bánh chè, lồi củ chày', 'Duỗi gối và gập hông. Đầu duy nhất của tứ đầu đi qua hai khớp.'),
	m('rong-ngoai', 'Cơ rộng ngoài', 'Vastus lateralis', 'Vastus lateralis', 'quadriceps', 'Mấu chuyển lớn, đường ráp xương đùi', 'Xương bánh chè', 'Duỗi gối. Đầu lớn nhất của tứ đầu đùi.'),
	m('rong-trong', 'Cơ rộng trong', 'Vastus medialis', 'Vastus medialis', 'quadriceps', 'Đường ráp xương đùi', 'Bờ trong xương bánh chè', 'Duỗi gối, giữ xương bánh chè không lệch ra ngoài.'),
	m('rong-giua', 'Cơ rộng giữa', 'Vastus intermedius', 'Vastus intermedius', 'quadriceps', 'Mặt trước thân xương đùi', 'Xương bánh chè', 'Duỗi gối, nằm dưới cơ thẳng đùi.'),
	m('nhi-dau-dui', 'Cơ nhị đầu đùi', 'Biceps femoris', 'Biceps femoris', 'hamstrings', 'Ụ ngồi, đường ráp xương đùi', 'Chỏm xương mác', 'Gập gối, xoay ngoài cẳng chân. Đầu dài duỗi hông.'),
	m('ban-gan', 'Cơ bán gân và bán màng', 'Semitendinosus and semimembranosus', 'Semitendinosus et semimembranosus', 'hamstrings', 'Ụ ngồi', 'Mặt trong đầu trên xương chày', 'Gập gối, duỗi hông, xoay trong cẳng chân.'),
	m('khep', 'Nhóm cơ khép đùi', 'Hip adductors', 'Adductores', 'adductors', 'Xương mu, ụ ngồi', 'Đường ráp xương đùi, mặt trong xương chày', 'Khép đùi. Cơ khép lớn còn giúp đứng dậy khi squat sâu.'),
	m('may', 'Cơ may', 'Sartorius', 'Sartorius', 'quadriceps', 'Gai chậu trước trên', 'Mặt trong đầu trên xương chày', 'Gập, dạng, xoay ngoài hông và gập gối. Cơ dài nhất cơ thể.'),
	m('bung-chan', 'Cơ bụng chân', 'Gastrocnemius', 'Gastrocnemius', 'calves', 'Hai lồi cầu xương đùi', 'Xương gót, qua gân Achilles', 'Nhón gót và gập gối. Khoẻ nhất khi gối thẳng.'),
	m('dep', 'Cơ dép', 'Soleus', 'Soleus', 'calves', 'Mặt sau xương chày và xương mác', 'Xương gót, qua gân Achilles', 'Nhón gót khi gối gập, giữ thăng bằng khi đứng.'),
	m('chay-truoc', 'Cơ chày trước', 'Tibialis anterior', 'Tibialis anterior', null, 'Mặt ngoài xương chày', 'Xương chêm trong, nền xương bàn 1', 'Gập mu bàn chân, nâng mũi chân khi bước.'),
	m('chay-sau', 'Cơ chày sau', 'Tibialis posterior', 'Tibialis posterior', 'calves', 'Mặt sau xương chày, xương mác', 'Xương thuyền, xương chêm', 'Nâng vòm bàn chân, nghiêng bàn chân vào trong.'),
	m('mac', 'Nhóm cơ mác', 'Fibularis (peroneal) muscles', 'Fibulares', 'calves', 'Mặt ngoài xương mác', 'Nền xương bàn 1 và 5', 'Nghiêng bàn chân ra ngoài, chống lật cổ chân.'),
	m('duoi-ngon-chan', 'Nhóm duỗi và gập ngón chân', 'Toe extensors and flexors', 'Extensores et flexores digitorum pedis', null, 'Xương chày, xương mác', 'Các đốt ngón chân', 'Duỗi hoặc gập ngón chân, bám đất khi bước.'),
	m('khoeo', 'Cơ khoeo', 'Popliteus', 'Popliteus', null, 'Lồi cầu ngoài xương đùi', 'Mặt sau đầu trên xương chày', 'Mở khoá gối khi bắt đầu gập từ tư thế thẳng.'),
	m('lien-suon', 'Cơ gian sườn ngoài', 'External intercostals', 'Intercostales externi', null, 'Bờ dưới xương sườn trên', 'Bờ trên xương sườn dưới', 'Nâng lồng ngực khi hít vào.'),
	m('hoanh', 'Cơ hoành', 'Diaphragm', 'Diaphragma', null, 'Mỏm mũi kiếm, sáu sườn dưới, đốt thắt lưng L1–L3', 'Mảng gân ở giữa vòm', 'Cơ chính khi hít vào: vòm hạ xuống, phổi nở ra. Lúc nâng tạ nặng, nó cùng thành bụng tạo áp lực giữ vững cột sống.'),
	m('san-chau', 'Cơ sàn chậu (nâng hậu môn)', 'Pelvic floor (levator ani)', 'Musculus levator ani', null, 'Mặt sau xương mu, gai ngồi', 'Xương cụt', 'Nâng đỡ bàng quang, ruột, tử cung và giúp nín tiểu. Tập bằng bài Kegel: siết như nhịn tiểu rồi thả.'),
	m('nhai', 'Nhóm cơ nhai', 'Chewing muscles', 'Musculi masticatorii', null, 'Cung gò má, hố thái dương', 'Xương hàm dưới', 'Đóng hàm, nghiền thức ăn.'),
	m('mat', 'Nhóm cơ biểu cảm', 'Facial muscles', 'Musculi faciei', null, 'Xương mặt', 'Da mặt', 'Tạo nét mặt: nhắm mắt, cười, nhíu mày.'),
	m('ban-tay', 'Cơ nội tại bàn tay', 'Intrinsic hand muscles', 'Musculi manus', null, 'Xương cổ tay và xương bàn', 'Các đốt ngón tay', 'Cử động tinh của ngón, đối ngón cái.'),
	m('ban-chan', 'Cơ nội tại bàn chân', 'Intrinsic foot muscles', 'Musculi pedis', null, 'Xương gót, xương bàn chân', 'Các đốt ngón chân', 'Giữ vòm bàn chân, ổn định khi đứng.'),
	tie('day-chang-goi', 'Dây chằng gối', 'Knee ligaments', 'Ligamenta genus', 'Xương đùi', 'Xương chày, xương mác', 'Bốn dải giữ xương đùi và xương chày không trượt khỏi nhau. Hay bị thương khi vặn gối, đổi hướng hoặc tiếp đất lệch.'),
	tie('sun-chem', 'Sụn chêm gối', 'Menisci', 'Menisci', 'Mâm chày', 'Mâm chày', 'Hai miếng sụn hình chữ C lót giữa xương đùi và xương chày, chia đều lực và giảm chấn cho gối.'),
	tie('gan-got', 'Gân gót (gân Achilles)', 'Achilles tendon', 'Tendo calcaneus', 'Cơ bụng chân và cơ dép', 'Mặt sau xương gót', 'Truyền lực của bắp chân xuống gót khi đi, chạy, nhảy. Khoẻ dần khi tập nhón gót chậm và nặng.'),
	tie('day-chang-vai', 'Sụn viền và dây chằng vai', 'Shoulder labrum and ligaments', 'Labrum glenoidale et ligamenta', 'Xương bả vai', 'Bờ ổ chảo, xương đòn, mỏm cùng', 'Ổ chảo rất nông, vai giữ được nhờ vòng sụn viền và các dây chằng quanh nó, cùng chóp xoay.')
];
export const MUSCLE = new Map(MUSCLES.map((x) => [x.id, x]));

const owner: (Muscle | null)[] = STRUCTURES.map((s) => (s.def ? (MUSCLE.get(s.id) ?? null) : null));
/** Mã các mesh thuộc một cơ */
export const PARTS = new Map(MUSCLES.map((x) => [x.id, owner.flatMap((o, i) => (o === x ? [i] : []))]));
/** Mesh của một cơ hoặc một đầu cơ */
export const partsOf = (id: string) => PARTS.get(id) ?? HEADS_BY_ID.get(id)?.parts ?? [];
export const muscleOf = (sid: number) => owner[sid] ?? null;
export const musclesIn = (g: Group) => MUSCLES.filter((x) => x.group === g);

/** Tên phần đang chỉ vào. Cơ có nhiều đầu thì gọi tên riêng của đầu đó. */
export function nameOf(sid: number): { vi: string; en: string } {
	const s = STRUCTURES[sid], m = owner[sid], vi = s.vi || m?.vi || s.id, en = s.en || m?.en || s.id;
	return s.s === 'M' ? { vi, en } : { vi: `${vi} ${s.s === 'L' ? 'trái' : 'phải'}`, en: `${s.s === 'L' ? 'Left' : 'Right'} ${en[0].toLowerCase()}${en.slice(1)}` };
}

/** `heads`: mức của từng đầu cơ, chỉ có khi bài này ăn vào các đầu không đều */
export type Load = { muscle: Muscle; level: number; heads?: { head: Head; level: number }[] };
/** Cơ chỉ tính là tham gia khi khớp nó điều khiển thật sự chuyển động (chóp xoay, đầu delta, cơ nhỏ). */
const CONDITIONAL = new Set(['nguc-be', 'rang-truoc', 'delta-truoc', 'delta-giua', 'delta-sau', 'tren-gai', 'duoi-gai', 'tron-be', 'duoi-vai', 'qua-canh-tay', 'canh-tay-quay', 'sap-ngua', 'nang-vai', 'nhieu-chan', 'vuong-that-lung', 'ngang-bung', 'bac-thang', 'gap-co-sau', 'duoi-cham', 'xoay-hong', 'cang-mac-dui', 'may', 'chay-sau', 'mac']);
const TRUNK = ['song-gap', 'song-duoi', 'song-nghieng', 'song-xoay'];
const DELT = { ant: 'delta-truoc', mid: 'delta-giua', post: 'delta-sau' };

/** Cặp đối nhau trong cùng một nhóm: gập và duỗi cổ tay, cúi và ngửa đầu */
const AGAINST: Record<string, string> = { 'gap-co-tay': 'duoi-co-tay', 'duoi-co-tay': 'gap-co-tay', 'uc-don-chum': 'goi', goi: 'uc-don-chum' };
/** Cùng nhóm nhưng tư thế làm một cơ yếu đi. Nguồn: squat không làm to cơ thẳng đùi (Kubo 2019), nhón gót khi ngồi không làm to bụng chân (Kinoshita 2023). */
function bias(id: string, prime: Set<string>, assist: Set<string>, motion?: Motion): number {
	if (!motion || motion.stretch) return 1;
	if (id === 'thang-dui') return prime.has('thang-dui') && prime.has('mong-lon') ? 0.45 : 1;
	if (id === 'bung-chan') return Math.min(motion.frames[0].p.L.knee, motion.frames[0].p.R.knee) > 60 ? 0.3 : 1;
	if (id === 'cheo-ngoai' || id === 'cheo-trong') return prime.has(id) ? 1 : 0.5;
	const vs = AGAINST[id];
	if (vs) return prime.has(vs) && !prime.has(id) ? 0.4 : 1;
	if (id === 'thang-bung') return prime.has('cheo-ngoai') && !prime.has(id) ? 0.5 : 1;
	return 1;
}

/**
 * Mức tham gia của từng cơ. free-exercise-db chỉ cho biết nhóm chính và nhóm phụ, nên đối chiếu thêm với
 * các khớp chuyển động trong mẫu: cơ có điều kiện mà khớp của nó đứng yên thì bỏ ra.
 */
export function loads(primary: readonly Group[], secondary: readonly Group[], motion?: Motion): Load[] {
	const moves = motion && !motion.stretch ? jointMoves(motion) : [];
	const prime = new Set(moves.flatMap((m) => m.action.prime)), assist = new Set(moves.flatMap((m) => m.action.assist));
	/** Bài xoay cánh tay: chóp xoay làm chính, delta chỉ phụ */
	const cuff = moves[0]?.action.id.startsWith('vai-xoay');
	const inGroup = (g: Group, main: boolean): Load[] => {
		const out: Load[] = [];
		for (const x of musclesIn(g)) {
			const head = g === 'shoulders' && motion?.delts && !cuff ? DELT[motion.delts] : null;
			let level = main ? 1 : 0.42;
			// Giữ thân tĩnh như plank: cơ ngang bụng làm đai dù không khớp nào đi
			if (x.id === 'ngang-bung' && motion && !motion.stretch && !TRUNK.some((t) => moves.some((v) => v.action.id === t))) level *= 0.5;
			else if (CONDITIONAL.has(x.id) && x.id !== head) {
				if (!prime.has(x.id) && !assist.has(x.id)) continue;
				if (!prime.has(x.id) || head || g === 'chest' || (cuff && x.id.startsWith('delta'))) level = main ? 0.42 : 0.28;
			}
			level *= bias(x.id, prime, assist, motion);
			const share = level && moves.length ? headShare(x.id, motion!, moves) : null;
			out.push({ muscle: x, level, ...(share ? { heads: headsOf(x.id).map((head) => ({ head, level: level * (share[head.id] ?? 1) })).sort((a, b) => b.level - a.level) } : {}) });
		}
		// Không khớp nào nói lên điều gì (giữ tĩnh, giãn cơ): dùng các cơ lớn của nhóm
		return out.length ? out : musclesIn(g).filter((x) => g !== 'shoulders' || x.id.startsWith('delta')).map((muscle) => ({ muscle, level: main ? 1 : 0.42 }));
	};
	return [...primary.flatMap((g) => inGroup(g, true)), ...secondary.filter((g) => !primary.includes(g)).flatMap((g) => inGroup(g, false))].sort((a, b) => b.level - a.level);
}
export const activation = (list: Load[]) => {
	const out = new Map(list.flatMap((l) => PARTS.get(l.muscle.id)!.map((p) => [p, l.level] as [number, number])));
	for (const l of list) for (const h of l.heads ?? []) for (const p of h.head.parts) out.set(p, h.level);
	return out;
};
/** Các cơ và đầu cơ chọn được khi lọc bài của một nhóm */
export const pickable = (g: Group) => musclesIn(g).flatMap((m) => [{ id: m.id, vi: m.vi, sub: false }, ...headsOf(m.id).filter((h) => h.when).map((h) => ({ id: h.id, vi: h.vi, sub: true }))]);
/** Mức của một cơ hoặc một đầu cơ trong bài, 0 nếu không tham gia */
export function levelOf(list: Load[], id: string): number {
	const h = HEADS_BY_ID.get(id), l = list.find((x) => x.muscle.id === (h?.muscle ?? id));
	return l ? (h ? (l.heads?.find((x) => x.head === h)?.level ?? l.level) : l.level) : 0;
}
