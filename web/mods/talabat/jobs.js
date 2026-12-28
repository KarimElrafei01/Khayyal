// Who is ordering, what, and from where. Each place is a kerb of a road: [road id, distance along it, side].
export const SHOPS = [
  { ar: 'كشري السلطان', en: 'Sultan koshary', food: ['علبتين كشري كبار', 'two large koshary'], at: ['main', -52, -1] },
  { ar: 'فول وطعمية عم سيد', en: 'Uncle Sayed, foul and taameya', food: ['فطار: فول وطعمية وعيش', 'breakfast: foul, taameya and bread'], at: ['cross', -30, -1] },
  { ar: 'حواوشي المعلم فتحي', en: 'Fathi’s hawawshi', food: ['تلاتة حواوشي حامي', 'three hot hawawshi'], at: ['wall', -38, -1] },
  { ar: 'فطير الحاجة أم علي', en: 'Om Ali’s feteer', food: ['فطيرة مشلتتة بالعسل', 'a layered feteer with honey'], at: ['north', 36, -1] },
  { ar: 'كبدة عم جابر', en: 'Uncle Gaber’s liver sandwiches', food: ['عشرة ساندويتش كبدة', 'ten liver sandwiches'], at: ['corniche', 8, 1] },
  { ar: 'مشويات أبو خالد', en: 'Abu Khaled’s grill', food: ['كيلو كفتة وكباب', 'a kilo of kofta and kebab'], at: ['garden', 66, 1] },
  { ar: 'عصير قصب الفرعون', en: 'Pharaoh sugarcane juice', food: ['أربع كوبايات قصب ومانجة', 'four cane and mango juices'], at: ['main', 72, 1] },
  { ar: 'حلويات ست الحسن', en: 'Set El Hosn sweets', food: ['صينية كنافة', 'a tray of konafa'], at: ['south', 22, 1] },
  { ar: 'محشي ماما نادية', en: 'Mama Nadia’s mahshi', food: ['حلة محشي مشكل', 'a pot of mixed mahshi'], at: ['cross', 112, 1] },
];
export const CUSTOMERS = [
  { ar: 'أم كريم', en: 'Om Karim', at: ['south', 46, -1], line: ['تسلم إيدك يا ابني', 'Bless your hands, son.'] },
  { ar: 'المهندس حسام', en: 'Engineer Hossam', at: ['garden', -48, -1], line: ['أخيرًا! جعان من الصبح', 'At last! Hungry since morning.'] },
  { ar: 'طنط سعاد', en: 'Tante Souad', at: ['wall', 18, -1], line: ['اطلع اشرب شاي', 'Come up and have some tea.'] },
  { ar: 'عم رمضان البواب', en: 'Ramadan the doorman', at: ['north', -82, -1], line: ['الأسانسير عطلان، سيبه معايا', 'The lift is broken, leave it with me.'] },
  { ar: 'دكتورة منى', en: 'Doctor Mona', at: ['cross', 58, 1], line: ['متشكرة جدًا، في ميعادك', 'Thank you so much, right on time.'] },
  { ar: 'الأستاذ فؤاد', en: 'Mr Fouad', at: ['main', 118, -1], line: ['خلي الباقي علشانك', 'Keep the change.'] },
  { ar: 'كابتن ميدو', en: 'Captain Mido', at: ['corniche', -62, 1], line: ['يا وحش! تسلم', 'You beast! Thanks.'] },
  { ar: 'مدام هالة', en: 'Madame Hala', at: ['corniche', 96, 1], line: ['ميرسي، العيال مستنيين', 'Merci, the children are waiting.'] },
  { ar: 'سمسمة ومازن', en: 'Somsoma and Mazen', at: ['south', -46, 1], line: ['الأكل وصل يا ماما!', 'Mum, the food is here!'] },
  { ar: 'الحاج عبده الترزي', en: 'Hagg Abdo the tailor', at: ['garden', 20, 1], line: ['ربنا يرزقك', 'May God provide for you.'] },
];
