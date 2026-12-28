import { DISH } from './foods.ts';

/** Chủ đề của câu hỏi nhanh, theo thứ tự hiện trên trang */
export const TOPICS = ['Tập luyện', 'Giảm mỡ', 'Ăn uống', 'Nghỉ ngơi', 'Hiểu lầm hay gặp'] as const;
export type Topic = (typeof TOPICS)[number];
/** Chỗ đặt câu hỏi gợi ý: các trang và hai thẻ của trang Dinh dưỡng */
export const PLACES = ['tuan', 'buoi-tap', 'tien-bo', 'an-ngu', 'ngu'] as const;
export type Place = (typeof PLACES)[number];
export type FaqRef = { vi: string; url: string };
export type Faq = { id: string; q: string; a: string; more?: string; place: Place[]; topic: Topic; refs: FaqRef[] };

const U = {
	acsm: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC12965823/',
	creatine: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5469049/',
	morton: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5867436/',
	refalo: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC11869894/',
	timing: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC3879660/',
	meal: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC9010393/',
	diets: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5470183/',
	eggs: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10870976/',
	caffeine: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7777221/',
	nata: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC3419563/',
	sleepLoss: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC9584849/',
	aasm: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4442216/',
	breakfast: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6352874/',
	fasting: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6304782/',
	deload: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC9811819/',
	detrain: 'https://www.mdpi.com/2813-0413/1/1/1',
	neural: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7892509/',
	hypertrophy: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC12927080/',
	rest: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC11349676/',
	concurrent: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8891239/',
	lowcarb: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8795871/',
	alcohol: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7739274/',
	alcoholMps: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC3922864/',
	timeDay: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10818109/',
	spot1: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10680576/',
	spot2: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8038840/',
	sweat: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6773238/',
	fluid: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5790864/',
	recovery: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC11057610/',
	runwalk: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4067491/',
	nosaka: 'https://www.jstage.jst.go.jp/article/ijshs/1/1/1_1_1/_article',
	cochrane: 'https://www.cochrane.org/evidence/CD004577_stretching-prevent-or-reduce-muscle-soreness-after-exercise',
	whoSodium: 'https://www.who.int/news-room/fact-sheets/detail/sodium-reduction',
	whoPa: 'https://www.who.int/news-room/fact-sheets/detail/physical-activity',
	fdcPho: 'https://fdc.nal.usda.gov/food-details/2707124/nutrients',
	fdcBun: 'https://fdc.nal.usda.gov/food-details/168914/nutrients'
} as const;

/** Một phần chuẩn trong bảng món của app, làm tròn chục */
const kcal = (id: string) => Math.round(DISH.get(id)!.n[0] / 10) * 10;
export const FAQ: Faq[] = [
	{
		id: 'tap-bung-giam-mo-bung', q: 'Tập bụng có giảm mỡ bụng không?', topic: 'Giảm mỡ',
		place: ['buoi-tap', 'tien-bo', 'an-ngu'],
		a: 'Bằng chứng còn chưa rõ. Vài thử nghiệm nhỏ gần đây thấy bài bụng kết hợp tập khác giảm mỡ bụng nhiều hơn một chút, nhưng mẫu ít và kết quả chưa đủ chắc. Phần lớn vẫn cho rằng tập luyện giảm mỡ toàn thân; tập bụng chủ yếu giúp cơ bụng chắc hơn.',
		refs: [{ vi: 'Brobakken 2023', url: U.spot1 }, { vi: 'Paoli 2021', url: U.spot2 }]
	},
	{
		id: 'com-toi-beo-khong', q: 'Ăn cơm tối có béo không?', topic: 'Hiểu lầm hay gặp',
		place: ['an-ngu', 'tuan'],
		a: 'Không hẳn. Ăn cơm tối không tự gây béo; giảm mỡ chủ yếu phụ thuộc tổng calo cả ngày. Nghiên cứu về ăn tối muộn còn trái chiều, nên điều đáng canh là tổng calo và phần ăn, không phải giờ ăn.',
		refs: [{ vi: 'Aragon 2017', url: U.diets }, { vi: 'Davis 2022', url: U.meal }]
	},
	{
		id: 'con-gai-tap-ta-to-khong', q: 'Con gái tập tạ có bị to không?', topic: 'Hiểu lầm hay gặp',
		place: ['tuan', 'buoi-tap', 'tien-bo'],
		a: 'Không. Khi tập cùng giáo án, nữ tăng cơ theo tỷ lệ tương đương nam; nam thường to hơn chủ yếu vì khối cơ ban đầu lớn hơn. Mức thay đổi của bạn còn tuỳ mức tạ, số buổi và ăn uống.',
		refs: [{ vi: 'Refalo 2025', url: U.refalo }]
	},
	{
		id: 'co-can-uong-whey-khong', q: 'Có cần uống whey không?', topic: 'Ăn uống',
		place: ['an-ngu', 'tien-bo'],
		a: 'Không bắt buộc. Whey chỉ là một cách tiện để bổ sung đạm; nếu bữa ăn hằng ngày đã đủ đạm thì uống thêm không giúp bạn tăng cơ nhiều hơn. Nghiên cứu thấy lợi ích của việc bổ sung đạm dừng lại quanh 1,6 g mỗi kg cân nặng mỗi ngày.',
		refs: [{ vi: 'Morton 2018', url: U.morton }]
	},
	{
		id: 'dau-co-hom-sau', q: 'Đau cơ hôm sau có phải tập đúng không?', topic: 'Hiểu lầm hay gặp',
		place: ['buoi-tap', 'tien-bo'],
		a: 'Không phải lúc nào cũng đúng. Đau cơ hôm sau thường do bạn làm việc mới hoặc nặng hơn, không phản ánh chính xác mức độ tập tốt hay cơ tăng bao nhiêu. Tập đúng vẫn có thể đau ít hoặc không đau, nhất là khi đã quen bài.',
		refs: [{ vi: 'Nosaka 2003', url: U.nosaka }]
	},
	{
		id: 'khong-dau-co-hieu-qua-khong', q: 'Không đau cơ có phải buổi tập không hiệu quả?', topic: 'Hiểu lầm hay gặp',
		place: ['buoi-tap', 'tien-bo'],
		a: 'Không. Cơ tăng nhờ tập nặng vừa sức và đều, không cần phải đau mới có kết quả; nhiều người tập đúng mà không đau, nhất là khi cơ đã quen. Nếu bạn tăng tạ hoặc số lần đều đặn thì buổi tập vẫn đang hiệu quả.',
		refs: [{ vi: 'Nosaka 2003', url: U.nosaka }]
	},
	{
		id: 'bao-lau-thay-ket-qua', q: 'Tập bao lâu thì thấy kết quả?', topic: 'Tập luyện',
		place: ['tuan', 'tien-bo'],
		a: 'Sức mạnh thường tăng trong 2 tới 4 tuần đầu, chủ yếu nhờ cơ thể làm quen động tác. Cơ to lên rõ hơn sau vài tháng; khoảng 3 tới 6 tháng đầu là lúc tăng nhiều nhất, sau đó chậm dần. Kết quả của bạn còn tuỳ tập đều, ăn đủ đạm và ngủ đủ.',
		refs: [{ vi: 'Škarabot 2021', url: U.neural }, { vi: 'Van Every 2025', url: U.hypertrophy }]
	},
	{
		id: 'nghi-1-2-tuan-mat-co-khong', q: 'Nghỉ một hai tuần có mất cơ không?', topic: 'Nghỉ ngơi',
		place: ['tuan', 'ngu', 'tien-bo'],
		a: 'Thường không đáng kể. Nghiên cứu trên người đã tập cho thấy nghỉ 1 tới 2 tuần không làm mất cơ rõ rệt, có thể bạn chỉ hơi chùng sức vài buổi đầu. Bằng chứng về thay đổi cơ sau nghỉ ngắn vẫn còn ít, nên cứ nghỉ khi cần rồi tập lại từ từ.',
		more: 'Quay lại tập thì buổi đầu giảm nhẹ hơn một chút để cơ quen lại.',
		refs: [{ vi: 'Bell 2022', url: U.deload }, { vi: 'Encarnação 2022', url: U.detrain }]
	},
	{
		id: 'tap-xong-an-ngay-hay-de-sau', q: 'Tập xong nên ăn ngay hay để sau?', topic: 'Ăn uống',
		place: ['buoi-tap', 'an-ngu'],
		a: 'Ăn ngay hay để sau đều được, miễn là tổng đạm cả ngày đủ. Nghiên cứu không thấy việc ăn sát giờ tập quan trọng bằng ăn đủ đạm kèm tập tạ đều. Bạn thấy đói thì ăn bữa gần nhất lúc thoải mái, không cần canh từng phút.',
		refs: [{ vi: 'Schoenfeld và Aragon 2013', url: U.timing }]
	},
	{
		id: 'creatine-la-gi', q: 'Creatine là gì, có hại thận không?', topic: 'Ăn uống',
		place: ['an-ngu'],
		a: 'Creatine là chất có sẵn trong thịt, cá và cơ thể bạn; uống bổ sung giúp tăng sức trong bài nặng và hỗ trợ tăng cơ. Người khoẻ mạnh dùng 3 tới 5 g mỗi ngày có vẻ an toàn, nghiên cứu không thấy bằng chứng gây hại thận. Người đã có bệnh thận nên hỏi bác sĩ trước khi dùng.',
		refs: [{ vi: 'Kreider 2017', url: U.creatine }]
	},
	{
		id: 'an-bao-nhieu-dam', q: 'Mỗi ngày ăn bao nhiêu đạm?', topic: 'Ăn uống',
		place: ['an-ngu', 'tien-bo'],
		a: 'Người tập tạ nên nhắm khoảng 1,6 g đạm mỗi kg cân nặng mỗi ngày. Ăn cao hơn mức đó không thấy giúp tăng cơ thêm trong nghiên cứu. Bạn có thể chia đạm ra các bữa trong ngày cho dễ ăn.',
		refs: [{ vi: 'Morton 2018', url: U.morton }]
	},
	{
		id: 'an-nhieu-trung-co-sao-khong', q: 'Ăn nhiều trứng có sao không?', topic: 'Ăn uống',
		place: ['an-ngu'],
		a: 'Với người khoẻ mạnh, ăn tới khoảng 1 quả trứng mỗi ngày có vẻ không làm tăng nguy cơ bệnh tim mạch. Bằng chứng ở mức gợi ý, chưa thật mạnh, và còn tuỳ phần còn lại của bữa ăn. Trứng là món ăn tiện và rẻ; bạn chỉ cần để ý cách nấu ít dầu mỡ.',
		more: 'Người có bệnh tim mạch hoặc đái tháo đường nên hỏi chuyên viên dinh dưỡng về phần trứng phù hợp.',
		refs: [{ vi: 'Virtanen và Larsson 2024', url: U.eggs }]
	},
	{
		id: 'ra-mo-hoi-nhieu-giam-mo-hon-khong', q: 'Ra mồ hôi nhiều có giảm mỡ hơn không?', topic: 'Giảm mỡ',
		place: ['buoi-tap', 'tien-bo', 'an-ngu'],
		a: 'Không. Mồ hôi chủ yếu là nước và muối, sinh ra để làm mát cơ thể; cân nhẹ hơn ngay sau buổi tập chủ yếu là bạn mất nước. Muốn giảm mỡ, bạn vẫn cần ăn ít calo hơn mức tiêu hao và tập đều.',
		refs: [{ vi: 'Baker 2019', url: U.sweat }, { vi: 'Kenefick 2018', url: U.fluid }, { vi: 'Aragon 2017', url: U.diets }]
	},
	{
		id: 'di-bo-hay-chay', q: 'Đi bộ hay chạy tốt hơn?', topic: 'Giảm mỡ',
		place: ['tuan', 'tien-bo', 'an-ngu'],
		a: 'Cả hai đều tốt. Nghiên cứu quan sát trên nhiều người thấy chạy gắn với giảm cân nhiều hơn đi bộ một chút, nhưng đi bộ vẫn có ích và dễ duy trì với người mới. Quan trọng là bạn tập đều và canh phần ăn, vì giảm mỡ vẫn cần ăn ít calo hơn mức tiêu hao.',
		refs: [{ vi: 'Williams 2013', url: U.runwalk }, { vi: 'Aragon 2017', url: U.diets }]
	},
	{
		id: 'tap-sang-hay-toi', q: 'Nên tập sáng hay tối?', topic: 'Tập luyện',
		place: ['tuan', 'ngu'],
		a: 'Tập lúc nào cũng được. Tổng hợp nghiên cứu cho thấy tập sáng hay tối cho kết quả sức mạnh và cơ tương tự nhau, nên bạn chọn giờ mình dễ duy trì nhất.',
		refs: [{ vi: 'McLeod 2024', url: U.timeDay }]
	},
	{
		id: 'bao-nhieu-hiep-la-du', q: 'Mỗi bài tập bao nhiêu hiệp là đủ?', topic: 'Tập luyện',
		place: ['tuan', 'buoi-tap'],
		a: 'Mới tập, mỗi bài ít nhất 2 hiệp là đủ; muốn tăng cơ thì nhắm từ khoảng 10 hiệp mỗi nhóm cơ mỗi tuần. Tăng nhiều hơn nữa thì lợi ích chậm lại, nên bạn hãy tập đều và tăng tạ dần thay vì cố nhồi thật nhiều.',
		refs: [{ vi: 'ACSM 2026', url: U.acsm }]
	},
	{
		id: 'co-phai-tap-toi-kiet-suc', q: 'Có phải tập tới kiệt sức mới hiệu quả?', topic: 'Tập luyện',
		place: ['buoi-tap', 'tien-bo'],
		a: 'Không cần. Dừng hiệp khi bạn còn làm được khoảng 2 tới 3 lần nữa vẫn đủ kích thích tăng cơ và sức. Tập tới kiệt sức không thấy giúp thêm kết quả, lại dễ mệt và dễ sai tư thế hơn.',
		refs: [{ vi: 'ACSM 2026', url: U.acsm }]
	},
	{
		id: 'bia-va-tap-luyen', q: 'Uống bia có ảnh hưởng tập luyện không?', topic: 'Ăn uống',
		place: ['an-ngu', 'ngu', 'tien-bo'],
		a: 'Có, chủ yếu khi bạn uống nhiều hoặc uống ngay sau buổi tập nặng. Rượu bia làm giảm tốc độ tổng hợp đạm của cơ trong vài giờ, nên uống thường xuyên sau tập có thể làm chậm hồi phục và tăng cơ. Thỉnh thoảng uống ít thì ảnh hưởng nhỏ hơn uống đều đặn.',
		refs: [{ vi: 'Lakićević 2019', url: U.alcohol }, { vi: 'Parr 2014', url: U.alcoholMps }]
	},
	{
		id: 'ngu-it-anh-huong-gi', q: 'Ngủ ít có ảnh hưởng gì?', topic: 'Nghỉ ngơi',
		place: ['ngu', 'tien-bo', 'tuan'],
		a: 'Thiếu ngủ kéo dài dễ làm bạn tăng cân, dễ ốm và tập kém sung hơn. Người lớn nên ngủ đủ 7 tiếng trở lên mỗi đêm. Thỉnh thoảng một đêm ngủ ít thì hôm sau tập nhẹ lại, đừng cố nặng.',
		refs: [{ vi: 'AASM 2015', url: U.aasm }, { vi: 'Craven 2022', url: U.sleepLoss }]
	},
	{
		id: 'nguoi-lon-tuoi-tap-ta-duoc-khong', q: 'Người lớn tuổi tập tạ được không?', topic: 'Tập luyện',
		place: ['tuan', 'buoi-tap'],
		a: 'Được, và rất nên tập. Với người khoẻ mạnh, tập tạ an toàn ở mọi lứa tuổi và giúp giữ cơ, sức mạnh, thăng bằng, đi lại. Nếu bạn lớn tuổi hoặc lâu rồi mới tập lại, hãy bắt đầu nhẹ và tăng dần; có bệnh nền thì hỏi bác sĩ trước.',
		refs: [{ vi: 'ACSM 2026', url: U.acsm }, { vi: 'Y tế Thế giới về vận động', url: U.whoPa }]
	},
	{
		id: 'cardio-co-lam-mat-co-khong', q: 'Cardio có làm mất cơ không?', topic: 'Hiểu lầm hay gặp',
		place: ['buoi-tap', 'tuan', 'tien-bo'],
		a: 'Không, nếu bạn vẫn ăn đủ đạm và tập tạ đều. Phân tích 43 nghiên cứu thấy tập tim mạch kèm tập tạ không làm giảm khối cơ hay sức mạnh tối đa; chỉ có thể giảm chút sức bật khi tập dồn cùng buổi. Bạn cứ chọn cách tập hợp lịch và nghỉ đủ nếu thấy quá mệt.',
		refs: [{ vi: 'Schumann 2022', url: U.concurrent }]
	},
	{
		id: 'cat-tinh-bot-giam-can-nhanh-hon-khong', q: 'Ăn kiêng cắt tinh bột có tốt hơn không?', topic: 'Giảm mỡ',
		place: ['an-ngu', 'tien-bo'],
		a: 'Không hơn rõ rệt. Tổng hợp 37 thử nghiệm ngẫu nhiên thấy cắt tinh bột hay ăn cân đối đều giảm cân gần như nhau trong 3 tới 8,5 tháng. Tổng calo vẫn là điều quyết định, nên bạn chọn cách ăn đủ no và duy trì lâu dài.',
		refs: [{ vi: 'Naude 2022', url: U.lowcarb }, { vi: 'Aragon 2017', url: U.diets }]
	},
	{
		id: 'nuoc-mam-do-an-man', q: 'Nước mắm và đồ ăn mặn có sao không?', topic: 'Ăn uống',
		place: ['an-ngu'],
		a: 'Nước mắm, nước tương, đồ chế biến sẵn và đồ ăn mặn là nguồn muối lớn trong bữa ăn Việt. Tổ chức Y tế Thế giới khuyên người lớn ăn dưới 2.000 mg natri mỗi ngày, tương đương dưới 5 g muối, khoảng một thìa cà phê. Bạn nêm nhẹ tay, pha loãng nước mắm và bớt nước chấm khi ăn bún phở.',
		refs: [{ vi: 'Y tế Thế giới về muối', url: U.whoSodium }]
	},
	{
		id: 'bun-pho-nhieu-calo-khong', q: 'Bún, phở nhiều calo không?', topic: 'Ăn uống',
		place: ['an-ngu', 'tien-bo'],
		a: `Tuỳ tô. Theo cách tính của app, một tô phở bò tái khoảng ${kcal('pho_bo_tai')} kcal, bún bò Huế khoảng ${kcal('bun_bo_hue')} kcal. Phần dễ đội lên là thịt mỡ, nước béo, thêm bánh và quẩy, nên đang giảm cân thì bạn chọn thịt nạc, bớt nước béo và bớt bánh.`,
		refs: [{ vi: 'FoodData Central, phở', url: U.fdcPho }, { vi: 'FoodData Central, bún', url: U.fdcBun }]
	},
	{
		id: 'mot-tuan-tap-may-buoi', q: 'Một tuần nên tập mấy buổi?', topic: 'Tập luyện',
		place: ['tuan', 'buoi-tap'],
		a: 'Nên tập tạ ít nhất 2 buổi mỗi tuần và chạm đủ các nhóm cơ lớn. Bạn có thể tập toàn thân mỗi buổi hoặc chia vùng cơ tuỳ lịch. Quan trọng là lịch bạn giữ được đều, không cần giáo án phức tạp.',
		refs: [{ vi: 'ACSM 2026', url: U.acsm }]
	},
	{
		id: 'nghi-giua-hiep-bao-lau', q: 'Nghỉ giữa hiệp bao lâu?', topic: 'Tập luyện',
		place: ['buoi-tap'],
		a: 'Nghỉ hơn 60 giây giữa các hiệp có thể nhích hơn một chút cho tăng cơ, còn quá 90 giây thì không thấy khác thêm rõ rệt. Bạn cứ nghỉ đủ để hiệp sau làm được số lần như ý; bài nặng thì nghỉ lâu hơn.',
		refs: [{ vi: 'Singer 2024', url: U.rest }]
	},
	{
		id: 'ca-phe-truoc-khi-tap', q: 'Cà phê trước khi tập có giúp gì không?', topic: 'Ăn uống',
		place: ['an-ngu', 'buoi-tap'],
		a: 'Có thể giúp bạn tỉnh và tập khoẻ hơn một chút, nhất là với bài sức bền hoặc bài ngắn cường độ cao. Caffeine thường được dùng khoảng 60 phút trước khi tập; không bắt buộc nếu bạn không quen. Uống muộn có thể làm khó ngủ, nên tránh nếu tập gần giờ đi ngủ.',
		refs: [{ vi: 'Guest 2021', url: U.caffeine }]
	},
	{
		id: 'giam-can-bao-nhieu-moi-tuan', q: 'Giảm cân bao nhiêu mỗi tuần là hợp lý?', topic: 'Giảm mỡ',
		place: ['an-ngu', 'tien-bo'],
		a: 'Giảm khoảng 0,5 tới 0,9 kg mỗi tuần và không nên vượt 1,5% cân nặng mỗi tuần là nhịp hợp lý. Giảm chậm hơn giúp giữ cơ tốt hơn, nhất là khi bạn đã gầy. Bạn cứ theo xu hướng vài tuần chứ đừng lo từng ngày.',
		more: 'Cân vài buổi sáng mỗi tuần để xem xu hướng, đừng lo khi cân nhích lên xuống trong ngày.',
		refs: [{ vi: 'Turocy 2011', url: U.nata }, { vi: 'Aragon 2017', url: U.diets }]
	},
	{
		id: 'bo-bua-sang-nhin-an-gian-doan', q: 'Bỏ bữa sáng hay nhịn ăn gián đoạn có tốt hơn không?', topic: 'Ăn uống',
		place: ['an-ngu', 'tuan'],
		a: 'Không hơn. Thử nghiệm ngẫu nhiên không thấy ăn sáng giúp giảm cân hơn bỏ sáng; nhịn ăn gián đoạn cũng giảm cân tương đương ăn uống bình thường nếu tổng calo như nhau. Bạn chọn nhịp nào thấy dễ sống và đủ chất nhất.',
		refs: [{ vi: 'Sievert 2019', url: U.breakfast }, { vi: 'Cioffi 2018', url: U.fasting }]
	},
	{
		id: 'co-can-ngay-nghi-khong', q: 'Có cần ngày nghỉ không?', topic: 'Nghỉ ngơi',
		place: ['tuan', 'ngu', 'buoi-tap'],
		a: 'Không cần nghỉ hoàn toàn mỗi ngày; đi bộ nhẹ hoặc tập nhóm cơ khác vẫn được. Nhưng cùng một nhóm cơ cần đủ thời gian hồi phục giữa các buổi, nhất là sau buổi tập nặng hoặc tới kiệt sức. Còn đau nhiều thì bạn cứ nghỉ thêm một ngày.',
		refs: [{ vi: 'Sousa 2024', url: U.recovery }]
	},
	{
		id: 'gian-co-truoc-tap-tranh-dau-co-khong', q: 'Giãn cơ trước hay sau tập có tránh đau cơ không?', topic: 'Hiểu lầm hay gặp',
		place: ['buoi-tap', 'ngu', 'tien-bo'],
		a: 'Không mấy hiệu quả. Tổng hợp thử nghiệm ngẫu nhiên thấy giãn cơ trước, sau hay cả hai đều không giảm đau cơ đáng kể, lợi ích nếu có rất nhỏ. Bạn vẫn có thể giãn nhẹ nếu thấy thoải mái, nhưng đừng trông vào nó để bớt đau cơ.',
		refs: [{ vi: 'Herbert 2022', url: U.cochrane }]
	}
];

/** Số ngày theo giờ máy, đổi một lần mỗi ngày */
export function dayNumber(t: number): number {
	const d = new Date(t);
	return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
}

/** Câu gợi ý cho một chỗ, đổi theo ngày và giữ nguyên trong ngày */
export function pickFaq(place: Place, t = Date.now()): Faq {
	const list = FAQ.filter((x) => x.place.includes(place));
	return list[(dayNumber(t) + PLACES.indexOf(place) * 2) % list.length]!;
}
