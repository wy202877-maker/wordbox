(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.WordBoxDict = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

/**
 * 内置离线英汉词典（覆盖日常高频、四六级、雅思与职场常用词）
 * 用于离线查词、智能联想以及复习选择题的高质量干扰项生成。
 */
const BUILTIN_DICT = {
  abandon: {
    word: 'abandon',
    phonetic: '/əˈbændən/',
    meanings: [
      { pos: 'v.', zh: '放弃；抛弃；遗弃' },
      { pos: 'n.', zh: '放任；狂热' },
    ],
    examples: [
      { en: 'They had to abandon the plan due to bad weather.', zh: '由于天气恶劣，他们不得不放弃这个计划。' },
    ],
  },
  ability: {
    word: 'ability',
    phonetic: '/əˈbɪləti/',
    meanings: [{ pos: 'n.', zh: '能力；才能；本领' }],
    examples: [
      { en: 'She has the ability to explain complex ideas clearly.', zh: '她有把复杂概念讲清楚的能力。' },
    ],
  },
  abstract: {
    word: 'abstract',
    phonetic: '/ˈæbstrækt/',
    meanings: [
      { pos: 'adj.', zh: '抽象的；理论上的' },
      { pos: 'n.', zh: '摘要；梗概' },
    ],
    examples: [
      { en: 'Truth and beauty are abstract concepts.', zh: '真与美都是抽象的概念。' },
    ],
  },
  abundant: {
    word: 'abundant',
    phonetic: '/əˈbʌndənt/',
    meanings: [{ pos: 'adj.', zh: '丰富的；充裕的；大量的' }],
    examples: [
      { en: 'The region has abundant natural resources.', zh: '该地区拥有丰富的自然资源。' },
    ],
  },
  accelerate: {
    word: 'accelerate',
    phonetic: '/əkˈseləreɪt/',
    meanings: [{ pos: 'v.', zh: '加速；促进；加快' }],
    examples: [
      { en: 'New technology continues to accelerate economic growth.', zh: '新技术持续加速经济增长。' },
    ],
  },
  accomplish: {
    word: 'accomplish',
    phonetic: '/əˈkʌmplɪʃ/',
    meanings: [{ pos: 'v.', zh: '完成；实现；达到' }],
    examples: [
      { en: 'We can accomplish much more by working together.', zh: '通过合作我们可以完成更多事情。' },
    ],
  },
  accurate: {
    word: 'accurate',
    phonetic: '/ˈækjərət/',
    meanings: [{ pos: 'adj.', zh: '准确的；精确的' }],
    examples: [
      { en: 'Please make sure the measurements are accurate.', zh: '请确保测量结果准确无误。' },
    ],
  },
  achieve: {
    word: 'achieve',
    phonetic: '/əˈtʃiːv/',
    meanings: [{ pos: 'v.', zh: '实现；取得；达到（目标）' }],
    examples: [
      { en: 'Persistence helped him achieve his dream.', zh: '坚持不懈帮助他实现了梦想。' },
    ],
  },
  acquire: {
    word: 'acquire',
    phonetic: '/əˈkwaɪər/',
    meanings: [{ pos: 'v.', zh: '获得；学到；收购' }],
    examples: [
      { en: 'It takes practice to acquire a new language.', zh: '掌握一门新语言需要不断练习。' },
    ],
  },
  adapt: {
    word: 'adapt',
    phonetic: '/əˈdæpt/',
    meanings: [{ pos: 'v.', zh: '适应；改编；调整' }],
    examples: [
      { en: 'Quickly adapting to change is a valuable skill.', zh: '快速适应变化是一项宝贵的技能。' },
    ],
  },
  adequate: {
    word: 'adequate',
    phonetic: '/ˈædɪkwət/',
    meanings: [{ pos: 'adj.', zh: '足够的；适当的；合格的' }],
    examples: [
      { en: 'Make sure you get adequate sleep every night.', zh: '确保你每晚都有充足的睡眠。' },
    ],
  },
  adjust: {
    word: 'adjust',
    phonetic: '/əˈdʒʌst/',
    meanings: [{ pos: 'v.', zh: '调整；校准；适应' }],
    examples: [
      { en: 'You can adjust the brightness of the screen.', zh: '你可以调整屏幕亮度。' },
    ],
  },
  admire: {
    word: 'admire',
    phonetic: '/ədˈmaɪər/',
    meanings: [{ pos: 'v.', zh: '钦佩；赞赏；欣赏' }],
    examples: [
      { en: 'I really admire her calm attitude under pressure.', zh: '我非常钦佩她在压力下冷静的态度。' },
    ],
  },
  advocate: {
    word: 'advocate',
    phonetic: '/ˈædvəkeɪt/',
    meanings: [
      { pos: 'v.', zh: '提倡；拥护；主张' },
      { pos: 'n.', zh: '倡导者；支持者' },
    ],
    examples: [
      { en: 'Many doctors advocate a balanced diet and daily exercise.', zh: '许多医生提倡均衡饮食和每日锻炼。' },
    ],
  },
  aesthetic: {
    word: 'aesthetic',
    phonetic: '/esˈθetɪk/',
    meanings: [
      { pos: 'adj.', zh: '审美的；美学的；有美感的' },
      { pos: 'n.', zh: '美学；审美观念' },
    ],
    examples: [
      { en: 'The building combines practical function with aesthetic appeal.', zh: '这座建筑兼顾实用功能与美感。' },
    ],
  },
  affect: {
    word: 'affect',
    phonetic: '/əˈfekt/',
    meanings: [{ pos: 'v.', zh: '影响；打动；使感染' }],
    examples: [
      { en: 'Lack of sleep can seriously affect your concentration.', zh: '睡眠不足会严重影响你的专注力。' },
    ],
  },
  algorithm: {
    word: 'algorithm',
    phonetic: '/ˈælɡərɪðəm/',
    meanings: [{ pos: 'n.', zh: '算法；计算程序' }],
    examples: [
      { en: 'The search engine uses an algorithm to rank results.', zh: '搜索引擎使用算法对结果进行排序。' },
    ],
  },
  allocate: {
    word: 'allocate',
    phonetic: '/ˈæləkeɪt/',
    meanings: [{ pos: 'v.', zh: '分配；划拨；分派' }],
    examples: [
      { en: 'We need to allocate more time to vocabulary review.', zh: '我们需要分配更多时间来复习单词。' },
    ],
  },
  alternative: {
    word: 'alternative',
    phonetic: '/ɔːlˈtɜːrnətɪv/',
    meanings: [
      { pos: 'n.', zh: '替代方案；可供选择的事物' },
      { pos: 'adj.', zh: '可供替代的；另类的' },
    ],
    examples: [
      { en: 'Cycling is a healthy alternative to driving.', zh: '骑自行车是开车的健康替代方式。' },
    ],
  },
  ambitious: {
    word: 'ambitious',
    phonetic: '/æmˈbɪʃəs/',
    meanings: [{ pos: 'adj.', zh: '有雄心的；野心勃勃的；宏大的' }],
    examples: [
      { en: 'They launched an ambitious plan to restore the forest.', zh: '他们启动了一项宏大的森林恢复计划。' },
    ],
  },
  analyze: {
    word: 'analyze',
    phonetic: '/ˈænəlaɪz/',
    meanings: [{ pos: 'v.', zh: '分析；解析；研究' }],
    examples: [
      { en: 'Scientists analyze the data to find hidden patterns.', zh: '科学家分析数据以寻找隐藏的规律。' },
    ],
  },
  anticipate: {
    word: 'anticipate',
    phonetic: '/ænˈtɪsɪpeɪt/',
    meanings: [{ pos: 'v.', zh: '预期；预料；期待' }],
    examples: [
      { en: 'We anticipate a sharp rise in demand next month.', zh: '我们预计下个月需求将大幅上升。' },
    ],
  },
  anxious: {
    word: 'anxious',
    phonetic: '/ˈæŋkʃəs/',
    meanings: [{ pos: 'adj.', zh: '焦虑的；担忧的；渴望的' }],
    examples: [
      { en: 'She felt anxious before the job interview.', zh: '面试前她感到有些焦虑。' },
    ],
  },
  apparent: {
    word: 'apparent',
    phonetic: '/əˈpærənt/',
    meanings: [{ pos: 'adj.', zh: '明显的；显而易见的；表面上的' }],
    examples: [
      { en: 'It soon became apparent that we needed a better map.', zh: '很快就很明显，我们需要一张更好的地图。' },
    ],
  },
  apple: {
    word: 'apple',
    phonetic: '/ˈæpl/',
    meanings: [{ pos: 'n.', zh: '苹果；苹果树' }],
    examples: [
      { en: 'An apple a day keeps the doctor away.', zh: '一天一苹果，医生远离我。' },
    ],
  },
  appreciate: {
    word: 'appreciate',
    phonetic: '/əˈpriːʃieɪt/',
    meanings: [{ pos: 'v.', zh: '感激；欣赏；理解；增值' }],
    examples: [
      { en: 'I truly appreciate your help and patience.', zh: '我非常感激你的帮助与耐心。' },
    ],
  },
  approach: {
    word: 'approach',
    phonetic: '/əˈproʊtʃ/',
    meanings: [
      { pos: 'n.', zh: '方法；途径；接近' },
      { pos: 'v.', zh: '接近；靠近；着手处理' },
    ],
    examples: [
      { en: 'We should try a different approach to solve this puzzle.', zh: '我们应该尝试一种不同的方法来解开这个难题。' },
    ],
  },
  appropriate: {
    word: 'appropriate',
    phonetic: '/əˈproʊpriət/',
    meanings: [{ pos: 'adj.', zh: '合适的；恰当的；相称的' }],
    examples: [
      { en: 'Choose an appropriate time to discuss the matter.', zh: '选择一个合适的时间来讨论这件事。' },
    ],
  },
  architecture: {
    word: 'architecture',
    phonetic: '/ˈɑːrkɪtektʃər/',
    meanings: [{ pos: 'n.', zh: '建筑学；建筑风格；系统架构' }],
    examples: [
      { en: 'The city is famous for its classical architecture.', zh: '这座城市以其古典建筑而闻名。' },
    ],
  },
  assert: {
    word: 'assert',
    phonetic: '/əˈsɜːrt/',
    meanings: [{ pos: 'v.', zh: '断言；宣称；维护（权利）' }],
    examples: [
      { en: 'She firmly asserted her right to speak.', zh: '她坚定地维护自己的发言权。' },
    ],
  },
  assess: {
    word: 'assess',
    phonetic: '/əˈses/',
    meanings: [{ pos: 'v.', zh: '评估；评定；估价' }],
    examples: [
      { en: 'The test helps teachers assess each student’s progress.', zh: '这项测试帮助老师评估每位学生的进步。' },
    ],
  },
  assume: {
    word: 'assume',
    phonetic: '/əˈsuːm/',
    meanings: [{ pos: 'v.', zh: '假设；假定；承担（责任）' }],
    examples: [
      { en: 'Never assume the answer without checking the facts.', zh: '在核实事实之前切勿想当然地假设答案。' },
    ],
  },
  authentic: {
    word: 'authentic',
    phonetic: '/ɔːˈθentɪk/',
    meanings: [{ pos: 'adj.', zh: '真实的；正宗的；可靠的' }],
    examples: [
      { en: 'This small restaurant serves authentic Sichuan cuisine.', zh: '这家小餐馆供应正宗的川菜。' },
    ],
  },
  autonomous: {
    word: 'autonomous',
    phonetic: '/ɔːˈtɑːnəməs/',
    meanings: [{ pos: 'adj.', zh: '自主的；自治的；自动的' }],
    examples: [
      { en: 'Autonomous vehicles rely on sensors and AI.', zh: '自动驾驶汽车依赖传感器和人工智能。' },
    ],
  },
  available: {
    word: 'available',
    phonetic: '/əˈveɪləbl/',
    meanings: [{ pos: 'adj.', zh: '可获得的；可用的；有空的' }],
    examples: [
      { en: 'Tickets are still available for tonight’s concert.', zh: '今晚音乐会的门票仍有售。' },
    ],
  },
  balance: {
    word: 'balance',
    phonetic: '/ˈbæləns/',
    meanings: [
      { pos: 'n.', zh: '平衡；均衡；余额' },
      { pos: 'v.', zh: '使平衡；权衡' },
    ],
    examples: [
      { en: 'Finding a balance between work and rest is essential.', zh: '在工作和休息之间找到平衡至关重要。' },
    ],
  },
  barrier: {
    word: 'barrier',
    phonetic: '/ˈbæriər/',
    meanings: [{ pos: 'n.', zh: '障碍；壁垒；屏障' }],
    examples: [
      { en: 'Learning English helps break down language barriers.', zh: '学习英语有助于打破语言障碍。' },
    ],
  },
  beneficial: {
    word: 'beneficial',
    phonetic: '/ˌbenɪˈfɪʃl/',
    meanings: [{ pos: 'adj.', zh: '有益的；有利的；有帮助的' }],
    examples: [
      { en: 'Morning walks are highly beneficial to your health.', zh: '晨间散步对你的健康非常有益。' },
    ],
  },
  book: {
    word: 'book',
    phonetic: '/bʊk/',
    meanings: [
      { pos: 'n.', zh: '书；书籍；本子' },
      { pos: 'v.', zh: '预订；预约' },
    ],
    examples: [
      { en: 'I read twenty pages of a book before going to sleep.', zh: '我睡前会读二十页书。' },
    ],
  },
  brilliant: {
    word: 'brilliant',
    phonetic: '/ˈbrɪliənt/',
    meanings: [{ pos: 'adj.', zh: '杰出的；灿烂的；聪颖的' }],
    examples: [
      { en: 'That was a brilliant solution to a tricky problem.', zh: '那是对一个棘手问题的绝妙解决方案。' },
    ],
  },
  calculate: {
    word: 'calculate',
    phonetic: '/ˈkælkjuleɪt/',
    meanings: [{ pos: 'v.', zh: '计算；估算；预测' }],
    examples: [
      { en: 'Let us calculate the total cost of the trip.', zh: '我们来计算一下这次旅行的总费用。' },
    ],
  },
  candidate: {
    word: 'candidate',
    phonetic: '/ˈkændɪdət/',
    meanings: [{ pos: 'n.', zh: '候选人；应试者；申请者' }],
    examples: [
      { en: 'Each candidate gave a five-minute presentation.', zh: '每位候选人都做了五分钟的演讲。' },
    ],
  },
  capable: {
    word: 'capable',
    phonetic: '/ˈkeɪpəbl/',
    meanings: [{ pos: 'adj.', zh: '有能力的；能干的；足以胜任的' }],
    examples: [
      { en: 'You are fully capable of mastering these words.', zh: '你完全有能力掌握这些单词。' },
    ],
  },
  capacity: {
    word: 'capacity',
    phonetic: '/kəˈpæsəti/',
    meanings: [{ pos: 'n.', zh: '容量；能力；生产力' }],
    examples: [
      { en: 'The stadium has a seating capacity of 50,000.', zh: '这座体育场可容纳五万名观众。' },
    ],
  },
  capture: {
    word: 'capture',
    phonetic: '/ˈkæptʃər/',
    meanings: [{ pos: 'v.', zh: '捕获；捕捉；记录；引起（注意）' }],
    examples: [
      { en: 'The photograph captures the peaceful beauty of autumn.', zh: '这张照片捕捉到了秋天宁静的美。' },
    ],
  },
  catalyst: {
    word: 'catalyst',
    phonetic: '/ˈkætəlɪst/',
    meanings: [{ pos: 'n.', zh: '催化剂；促成因素' }],
    examples: [
      { en: 'Her speech acted as a catalyst for positive change.', zh: '她的演讲成为了积极变革的催化剂。' },
    ],
  },
  category: {
    word: 'category',
    phonetic: '/ˈkætəɡɔːri/',
    meanings: [{ pos: 'n.', zh: '类别；种类；范畴' }],
    examples: [
      { en: 'Sort the books by category on the shelf.', zh: '把书架上的书按类别整理好。' },
    ],
  },
  cautious: {
    word: 'cautious',
    phonetic: '/ˈkɔːʃəs/',
    meanings: [{ pos: 'adj.', zh: '谨慎的；小心的；慎重的' }],
    examples: [
      { en: 'Investors remain cautious about the new market.', zh: '投资者对这个新市场保持谨慎态度。' },
    ],
  },
  challenge: {
    word: 'challenge',
    phonetic: '/ˈtʃælɪndʒ/',
    meanings: [
      { pos: 'n.', zh: '挑战；难题' },
      { pos: 'v.', zh: '向……挑战；质疑' },
    ],
    examples: [
      { en: 'Every challenge is an opportunity to grow.', zh: '每一次挑战都是一次成长的机会。' },
    ],
  },
  clarity: {
    word: 'clarity',
    phonetic: '/ˈklærəti/',
    meanings: [{ pos: 'n.', zh: '清晰；明晰；清澈' }],
    examples: [
      { en: 'Write with clarity so everyone understands your point.', zh: '写作要清晰明了，让每个人都能理解你的观点。' },
    ],
  },
  collaborate: {
    word: 'collaborate',
    phonetic: '/kəˈlæbəreɪt/',
    meanings: [{ pos: 'v.', zh: '合作；协作；共同研究' }],
    examples: [
      { en: 'Designers and engineers collaborate closely on every feature.', zh: '设计师和工程师在每个功能上紧密合作。' },
    ],
  },
  commit: {
    word: 'commit',
    phonetic: '/kəˈmɪt/',
    meanings: [{ pos: 'v.', zh: '承诺；投入；致力于；犯（错）' }],
    examples: [
      { en: 'Commit ten minutes a day to reviewing your vocabulary.', zh: '每天投入十分钟来复习你的词汇。' },
    ],
  },
  communicate: {
    word: 'communicate',
    phonetic: '/kəˈmjuːnɪkeɪt/',
    meanings: [{ pos: 'v.', zh: '交流；沟通；传达' }],
    examples: [
      { en: 'Good teams communicate openly and respectfully.', zh: '优秀的团队会坦诚且互相尊重地沟通。' },
    ],
  },
  compare: {
    word: 'compare',
    phonetic: '/kəmˈper/',
    meanings: [{ pos: 'v.', zh: '比较；对比；比作' }],
    examples: [
      { en: 'Compare the two translations to see the subtle difference.', zh: '对比这两个译文，看看其中的细微差别。' },
    ],
  },
  compelling: {
    word: 'compelling',
    phonetic: '/kəmˈpelɪŋ/',
    meanings: [{ pos: 'adj.', zh: '引人入胜的；令人信服的；极具吸引力的' }],
    examples: [
      { en: 'She presented a compelling argument backed by evidence.', zh: '她提出了一个有理有据、令人信服的论点。' },
    ],
  },
  comprehensive: {
    word: 'comprehensive',
    phonetic: '/ˌkɑːmprɪˈhensɪv/',
    meanings: [{ pos: 'adj.', zh: '全面的；综合的；详尽的' }],
    examples: [
      { en: 'This guide offers a comprehensive overview of grammar.', zh: '这本指南提供了全面的语法概述。' },
    ],
  },
  concentrate: {
    word: 'concentrate',
    phonetic: '/ˈkɑːnsntreɪt/',
    meanings: [{ pos: 'v.', zh: '集中注意力；专心；浓缩' }],
    examples: [
      { en: 'Turn off notifications so you can concentrate on studying.', zh: '关掉通知，这样你就能专心学习。' },
    ],
  },
  concept: {
    word: 'concept',
    phonetic: '/ˈkɑːnsept/',
    meanings: [{ pos: 'n.', zh: '概念；观念；理念' }],
    examples: [
      { en: 'Spaced repetition is a proven concept in memory science.', zh: '间隔重复是记忆科学中经过验证的理念。' },
    ],
  },
  concise: {
    word: 'concise',
    phonetic: '/kənˈsaɪs/',
    meanings: [{ pos: 'adj.', zh: '简明的；简洁的；简练的' }],
    examples: [
      { en: 'A concise definition is much easier to remember.', zh: '简洁的释义更容易记住。' },
    ],
  },
  confidence: {
    word: 'confidence',
    phonetic: '/ˈkɑːnfɪdəns/',
    meanings: [{ pos: 'n.', zh: '信心；自信；信任' }],
    examples: [
      { en: 'Regular practice builds confidence when speaking English.', zh: '规律练习能增强说英语时的自信。' },
    ],
  },
  consequence: {
    word: 'consequence',
    phonetic: '/ˈkɑːnsɪkwəns/',
    meanings: [{ pos: 'n.', zh: '结果；后果；重要性' }],
    examples: [
      { en: 'Think carefully about the consequences of your decision.', zh: '仔细考虑你决定可能带来的后果。' },
    ],
  },
  consistent: {
    word: 'consistent',
    phonetic: '/kənˈsɪstənt/',
    meanings: [{ pos: 'adj.', zh: '持续的；一致的；始终如一的' }],
    examples: [
      { en: 'Consistent daily effort beats last-minute cramming.', zh: '每天持续的努力胜过临时抱佛脚。' },
    ],
  },
  context: {
    word: 'context',
    phonetic: '/ˈkɑːntekst/',
    meanings: [{ pos: 'n.', zh: '上下文；语境；背景' }],
    examples: [
      { en: 'Learning words in context makes them stick longer.', zh: '在语境中记单词能让你记得更久。' },
    ],
  },
  contribute: {
    word: 'contribute',
    phonetic: '/kənˈtrɪbjuːt/',
    meanings: [{ pos: 'v.', zh: '贡献；促成；投稿；捐赠' }],
    examples: [
      { en: 'Everyone contributed valuable ideas to the discussion.', zh: '每个人都为讨论贡献了宝贵的想法。' },
    ],
  },
  convenient: {
    word: 'convenient',
    phonetic: '/kənˈviːniənt/',
    meanings: [{ pos: 'adj.', zh: '方便的；便利的；就近的' }],
    examples: [
      { en: 'A digital wordbook is convenient to review anywhere.', zh: '电子单词本方便随时随地复习。' },
    ],
  },
  creative: {
    word: 'creative',
    phonetic: '/kriˈeɪtɪv/',
    meanings: [{ pos: 'adj.', zh: '有创造力的；创新的；创意的' }],
    examples: [
      { en: 'Reading widely sparks creative thinking.', zh: '广泛阅读能激发创造性思维。' },
    ],
  },
  crucial: {
    word: 'crucial',
    phonetic: '/ˈkruːʃl/',
    meanings: [{ pos: 'adj.', zh: '至关重要的；关键性的' }],
    examples: [
      { en: 'Active recall is crucial for long-term memory.', zh: '主动回忆对长期记忆至关重要。' },
    ],
  },
  curious: {
    word: 'curious',
    phonetic: '/ˈkjʊriəs/',
    meanings: [{ pos: 'adj.', zh: '好奇的；求知欲强的；奇特的' }],
    examples: [
      { en: 'Stay curious and keep asking good questions.', zh: '保持好奇心，不断提出好问题。' },
    ],
  },
  decade: {
    word: 'decade',
    phonetic: '/ˈdekeɪd/',
    meanings: [{ pos: 'n.', zh: '十年；十年期' }],
    examples: [
      { en: 'Technology has changed dramatically over the past decade.', zh: '过去十年间科技发生了翻天覆地的变化。' },
    ],
  },
  dedicate: {
    word: 'dedicate',
    phonetic: '/ˈdedɪkeɪt/',
    meanings: [{ pos: 'v.', zh: '奉献；致力于；题献' }],
    examples: [
      { en: 'She dedicated her career to marine conservation.', zh: '她将自己的职业生涯奉献给了海洋保护事业。' },
    ],
  },
  define: {
    word: 'define',
    phonetic: '/dɪˈfaɪn/',
    meanings: [{ pos: 'v.', zh: '定义；阐明；界定' }],
    examples: [
      { en: 'Can you define this term in simple words?', zh: '你能用简单的语言定义这个术语吗？' },
    ],
  },
  deliberate: {
    word: 'deliberate',
    phonetic: '/dɪˈlɪbərət/',
    meanings: [
      { pos: 'adj.', zh: '故意的；深思熟虑的；从容的' },
      { pos: 'v.', zh: '仔细考虑；商议' },
    ],
    examples: [
      { en: 'Deliberate practice focuses on improving weak spots.', zh: '刻意练习专注于攻克薄弱环节。' },
    ],
  },
  demonstrate: {
    word: 'demonstrate',
    phonetic: '/ˈdemənstreɪt/',
    meanings: [{ pos: 'v.', zh: '证明；演示；展示' }],
    examples: [
      { en: 'The experiment clearly demonstrates how light bends.', zh: '这个实验清晰地演示了光是如何折射的。' },
    ],
  },
  determine: {
    word: 'determine',
    phonetic: '/dɪˈtɜːrmɪn/',
    meanings: [{ pos: 'v.', zh: '决定；确定；测定' }],
    examples: [
      { en: 'Your daily habits largely determine your future.', zh: '你的日常习惯在很大程度上决定了你的未来。' },
    ],
  },
  develop: {
    word: 'develop',
    phonetic: '/dɪˈveləp/',
    meanings: [{ pos: 'v.', zh: '发展；开发；培养；养成' }],
    examples: [
      { en: 'Try to develop the habit of reviewing notes each evening.', zh: '试着养成每晚复习笔记的习惯。' },
    ],
  },
  diligent: {
    word: 'diligent',
    phonetic: '/ˈdɪlɪdʒənt/',
    meanings: [{ pos: 'adj.', zh: '勤奋的；勤勉的；认真刻苦的' }],
    examples: [
      { en: 'Diligent students review their mistakes carefully.', zh: '勤奋的学生会认真复盘自己的错题。' },
    ],
  },
  dimension: {
    word: 'dimension',
    phonetic: '/daɪˈmenʃn/',
    meanings: [{ pos: 'n.', zh: '维度；尺寸；方面' }],
    examples: [
      { en: 'Travel adds a new dimension to our understanding of culture.', zh: '旅行让我们对文化的理解增添了新的维度。' },
    ],
  },
  discover: {
    word: 'discover',
    phonetic: '/dɪˈskʌvər/',
    meanings: [{ pos: 'v.', zh: '发现；发觉；找到' }],
    examples: [
      { en: 'She discovered a quiet cafe near the library.', zh: '她在图书馆附近发现了一家安静的咖啡馆。' },
    ],
  },
  distinct: {
    word: 'distinct',
    phonetic: '/dɪˈstɪŋkt/',
    meanings: [{ pos: 'adj.', zh: '明显的；截然不同的；独特的' }],
    examples: [
      { en: 'Each region has its own distinct dialect and cuisine.', zh: '每个地区都有自己独特的方言和美食。' },
    ],
  },
  diverse: {
    word: 'diverse',
    phonetic: '/daɪˈvɜːrs/',
    meanings: [{ pos: 'adj.', zh: '多样的；多元的；不同的' }],
    examples: [
      { en: 'The library holds a diverse collection of books.', zh: '这座图书馆藏有种类繁多的书籍。' },
    ],
  },
  dynamic: {
    word: 'dynamic',
    phonetic: '/daɪˈnæmɪk/',
    meanings: [
      { pos: 'adj.', zh: '动态的；充满活力的；不断变化的' },
      { pos: 'n.', zh: '动力；动态；互动关系' },
    ],
    examples: [
      { en: 'Language is a living, dynamic system.', zh: '语言是一个鲜活且不断变化的系统。' },
    ],
  },
  efficient: {
    word: 'efficient',
    phonetic: '/ɪˈfɪʃnt/',
    meanings: [{ pos: 'adj.', zh: '高效的；有效率的' }],
    examples: [
      { en: 'Short, focused sessions are the most efficient way to memorize words.', zh: '短时专注的学习是记单词最高效的方式。' },
    ],
  },
  elaborate: {
    word: 'elaborate',
    phonetic: '/ɪˈlæbərət/',
    meanings: [
      { pos: 'adj.', zh: '精心制作的；详尽的；复杂的' },
      { pos: 'v.', zh: '详述；详细阐述' },
    ],
    examples: [
      { en: 'Could you elaborate on that idea with an example?', zh: '你能举个例子详细阐述一下那个想法吗？' },
    ],
  },
  elegant: {
    word: 'elegant',
    phonetic: '/ˈelɪɡənt/',
    meanings: [{ pos: 'adj.', zh: '优雅的；简练精妙的；雅致的' }],
    examples: [
      { en: 'The mathematician found an elegant proof in three lines.', zh: '这位数学家用三行就给出了一个精妙的证明。' },
    ],
  },
  eliminate: {
    word: 'eliminate',
    phonetic: '/ɪˈlɪmɪneɪt/',
    meanings: [{ pos: 'v.', zh: '消除；排除；淘汰' }],
    examples: [
      { en: 'Careful editing helped eliminate all spelling errors.', zh: '仔细校对帮助消除了所有拼写错误。' },
    ],
  },
  eloquent: {
    word: 'eloquent',
    phonetic: '/ˈeləkwənt/',
    meanings: [{ pos: 'adj.', zh: '雄辩的；有口才的；富有表现力的' }],
    examples: [
      { en: 'He delivered an eloquent speech that moved the audience.', zh: '他发表了一场打动观众的精彩演讲。' },
    ],
  },
  emerge: {
    word: 'emerge',
    phonetic: '/ɪˈmɜːrdʒ/',
    meanings: [{ pos: 'v.', zh: '出现；浮现；显露' }],
    examples: [
      { en: 'The sun slowly emerged from behind the mountains.', zh: '太阳缓缓从群山后升起。' },
    ],
  },
  emphasize: {
    word: 'emphasize',
    phonetic: '/ˈemfəsaɪz/',
    meanings: [{ pos: 'v.', zh: '强调；着重；突出' }],
    examples: [
      { en: 'The teacher emphasized the importance of pronunciation.', zh: '老师强调了发音的重要性。' },
    ],
  },
  encounter: {
    word: 'encounter',
    phonetic: '/ɪnˈkaʊntər/',
    meanings: [
      { pos: 'v.', zh: '遇到；遭遇；邂逅' },
      { pos: 'n.', zh: '相遇；遭遇' },
    ],
    examples: [
      { en: 'Add any unfamiliar words you encounter while reading.', zh: '把你在阅读中遇到的陌生单词都加进去。' },
    ],
  },
  encourage: {
    word: 'encourage',
    phonetic: '/ɪnˈkɜːrɪdʒ/',
    meanings: [{ pos: 'v.', zh: '鼓励；激励；促进' }],
    examples: [
      { en: 'Small milestones encourage learners to keep going.', zh: '小小的里程碑能鼓励学习者继续坚持。' },
    ],
  },
  endure: {
    word: 'endure',
    phonetic: '/ɪnˈdjʊr/',
    meanings: [{ pos: 'v.', zh: '忍受；持久；经受住' }],
    examples: [
      { en: 'Great literature endures across generations.', zh: '伟大的文学作品历经世代而不衰。' },
    ],
  },
  enhance: {
    word: 'enhance',
    phonetic: '/ɪnˈhæns/',
    meanings: [{ pos: 'v.', zh: '提高；增强；改善' }],
    examples: [
      { en: 'Listening to podcasts can enhance your comprehension.', zh: '听播客可以提升你的听力理解能力。' },
    ],
  },
  enthusiasm: {
    word: 'enthusiasm',
    phonetic: '/ɪnˈθjuːziæzəm/',
    meanings: [{ pos: 'n.', zh: '热情；热忱；积极性' }],
    examples: [
      { en: 'She approached the new project with great enthusiasm.', zh: '她满怀热情地投入到这个新项目中。' },
    ],
  },
  environment: {
    word: 'environment',
    phonetic: '/ɪnˈvaɪrənmənt/',
    meanings: [{ pos: 'n.', zh: '环境；周围状况；自然环境' }],
    examples: [
      { en: 'A quiet environment makes studying much easier.', zh: '安静的环境让学习轻松很多。' },
    ],
  },
  ephemeral: {
    word: 'ephemeral',
    phonetic: '/ɪˈfemərəl/',
    meanings: [{ pos: 'adj.', zh: '短暂的；转瞬即逝的；朝生暮死的' }],
    examples: [
      { en: 'Cherry blossoms remind us of ephemeral beauty.', zh: '樱花让我们想起转瞬即逝的美好。' },
    ],
  },
  essential: {
    word: 'essential',
    phonetic: '/ɪˈsenʃl/',
    meanings: [
      { pos: 'adj.', zh: '必不可少的；基本的；本质的' },
      { pos: 'n.', zh: '必需品；要点' },
    ],
    examples: [
      { en: 'Water is essential for all forms of life.', zh: '水对所有生命形式都是必不可少的。' },
    ],
  },
  establish: {
    word: 'establish',
    phonetic: '/ɪˈstæblɪʃ/',
    meanings: [{ pos: 'v.', zh: '建立；设立；确立' }],
    examples: [
      { en: 'Establish a simple daily routine for vocabulary review.', zh: '为词汇复习建立一个简单的每日习惯。' },
    ],
  },
  evaluate: {
    word: 'evaluate',
    phonetic: '/ɪˈvæljueɪt/',
    meanings: [{ pos: 'v.', zh: '评价；评估；估算' }],
    examples: [
      { en: 'Quizzes help you evaluate which words need more practice.', zh: '小测验能帮你评估哪些单词需要更多练习。' },
    ],
  },
  evidence: {
    word: 'evidence',
    phonetic: '/ˈevɪdəns/',
    meanings: [{ pos: 'n.', zh: '证据；证明；迹象' }],
    examples: [
      { en: 'There is strong evidence that sleep consolidates memory.', zh: '有充分证据表明睡眠能巩固记忆。' },
    ],
  },
  evolve: {
    word: 'evolve',
    phonetic: '/ɪˈvɑːlv/',
    meanings: [{ pos: 'v.', zh: '演变；进化；逐步发展' }],
    examples: [
      { en: 'Our study methods evolve as we learn what works best.', zh: '随着我们了解什么最有效，学习方法也在不断演进。' },
    ],
  },
  exceed: {
    word: 'exceed',
    phonetic: '/ɪkˈsiːd/',
    meanings: [{ pos: 'v.', zh: '超过；超越；胜过' }],
    examples: [
      { en: 'Her exam score exceeded everyone’s expectations.', zh: '她的考试成绩超出了所有人的预期。' },
    ],
  },
  exquisite: {
    word: 'exquisite',
    phonetic: '/ɪkˈskwɪzɪt/',
    meanings: [{ pos: 'adj.', zh: '精致的；精美的；敏锐的' }],
    examples: [
      { en: 'The museum displays exquisite porcelain from the Song dynasty.', zh: '博物馆展出了宋代精美的瓷器。' },
    ],
  },
  facilitate: {
    word: 'facilitate',
    phonetic: '/fəˈsɪlɪteɪt/',
    meanings: [{ pos: 'v.', zh: '促进；促使；使便利' }],
    examples: [
      { en: 'Flashcards facilitate rapid recall of meanings.', zh: '词卡能促进词义的快速回忆。' },
    ],
  },
  feasible: {
    word: 'feasible',
    phonetic: '/ˈfiːzəbl/',
    meanings: [{ pos: 'adj.', zh: '可行的；行得通的；合理的' }],
    examples: [
      { en: 'Learning ten new words a day is completely feasible.', zh: '每天学十个新单词是完全可行的。' },
    ],
  },
  flexible: {
    word: 'flexible',
    phonetic: '/ˈfleksəbl/',
    meanings: [{ pos: 'adj.', zh: '灵活的；柔韧的；可变通的' }],
    examples: [
      { en: 'A flexible schedule lets you study whenever you have spare time.', zh: '灵活的计划让你随时利用碎片时间学习。' },
    ],
  },
  flourish: {
    word: 'flourish',
    phonetic: '/ˈflɜːrɪʃ/',
    meanings: [{ pos: 'v.', zh: '繁荣；蓬勃发展；茂盛' }],
    examples: [
      { en: 'Wildflowers flourish across the valley in spring.', zh: '春天山谷里野花盛开。' },
    ],
  },
  fluent: {
    word: 'fluent',
    phonetic: '/ˈfluːənt/',
    meanings: [{ pos: 'adj.', zh: '流利的；流畅的；娴熟的' }],
    examples: [
      { en: 'After two years of practice, he became fluent in English.', zh: '经过两年练习，他的英语变得非常流利。' },
    ],
  },
  focus: {
    word: 'focus',
    phonetic: '/ˈfoʊkəs/',
    meanings: [
      { pos: 'v.', zh: '集中；聚焦；专注于' },
      { pos: 'n.', zh: '焦点；重点' },
    ],
    examples: [
      { en: 'Focus on understanding rather than rote memorization.', zh: '把重点放在理解上，而不是死记硬背。' },
    ],
  },
  foster: {
    word: 'foster',
    phonetic: '/ˈfɔːstər/',
    meanings: [{ pos: 'v.', zh: '培养；促进；培育；收养' }],
    examples: [
      { en: 'Good teachers foster curiosity in their students.', zh: '好老师会培养学生的好奇心。' },
    ],
  },
  fundamental: {
    word: 'fundamental',
    phonetic: '/ˌfʌndəˈmentl/',
    meanings: [
      { pos: 'adj.', zh: '基本的；根本的；基础的' },
      { pos: 'n.', zh: '基本原则；基础' },
    ],
    examples: [
      { en: 'Vocabulary is a fundamental building block of reading.', zh: '词汇是阅读的基本基石。' },
    ],
  },
  generate: {
    word: 'generate',
    phonetic: '/ˈdʒenəreɪt/',
    meanings: [{ pos: 'v.', zh: '产生；生成；引起' }],
    examples: [
      { en: 'Solar panels generate clean electricity from sunlight.', zh: '太阳能板利用阳光产生清洁电力。' },
    ],
  },
  genuine: {
    word: 'genuine',
    phonetic: '/ˈdʒenjuɪn/',
    meanings: [{ pos: 'adj.', zh: '真诚的；真正的；纯正的' }],
    examples: [
      { en: 'She showed genuine interest in learning about local history.', zh: '她对了解当地历史表现出真诚的兴趣。' },
    ],
  },
  gradual: {
    word: 'gradual',
    phonetic: '/ˈɡrædʒuəl/',
    meanings: [{ pos: 'adj.', zh: '逐渐的；逐步的；平缓的' }],
    examples: [
      { en: 'Language fluency comes from gradual improvement.', zh: '语言的流利来自循序渐进的提升。' },
    ],
  },
  gratitude: {
    word: 'gratitude',
    phonetic: '/ˈɡrætɪtuːd/',
    meanings: [{ pos: 'n.', zh: '感激；感谢；感恩之情' }],
    examples: [
      { en: 'He wrote a heartfelt note to express his gratitude.', zh: '他写了一封真挚的信表达感激之情。' },
    ],
  },
  harmony: {
    word: 'harmony',
    phonetic: '/ˈhɑːrməni/',
    meanings: [{ pos: 'n.', zh: '和谐；融洽；和声' }],
    examples: [
      { en: 'Humans should live in harmony with nature.', zh: '人类应当与自然和谐共处。' },
    ],
  },
  hello: {
    word: 'hello',
    phonetic: '/həˈloʊ/',
    meanings: [
      { pos: 'int.', zh: '你好；喂' },
      { pos: 'n.', zh: '招呼；问候' },
    ],
    examples: [
      { en: 'Hello! Welcome back to your daily word review.', zh: '你好！欢迎回到你的每日单词复习。' },
    ],
  },
  hesitate: {
    word: 'hesitate',
    phonetic: '/ˈhezɪteɪt/',
    meanings: [{ pos: 'v.', zh: '犹豫；迟疑；顾虑' }],
    examples: [
      { en: 'Do not hesitate to look up any word you are unsure of.', zh: '遇到不确定的单词时不要犹豫，立刻查一查。' },
    ],
  },
  horizon: {
    word: 'horizon',
    phonetic: '/həˈraɪzn/',
    meanings: [{ pos: 'n.', zh: '地平线；眼界；视野' }],
    examples: [
      { en: 'Learning a foreign language broadens your horizons.', zh: '学习外语能开阔你的眼界。' },
    ],
  },
  humble: {
    word: 'humble',
    phonetic: '/ˈhʌmbl/',
    meanings: [{ pos: 'adj.', zh: '谦逊的；谦虚的；简朴的' }],
    examples: [
      { en: 'Despite his success, he remained humble and approachable.', zh: '尽管取得了成功，他依然保持谦逊平易近人。' },
    ],
  },
  hypothesis: {
    word: 'hypothesis',
    phonetic: '/haɪˈpɑːθəsɪs/',
    meanings: [{ pos: 'n.', zh: '假设；假说；猜想' }],
    examples: [
      { en: 'Experiments are designed to test a scientific hypothesis.', zh: '实验旨在检验科学假设。' },
    ],
  },
  identify: {
    word: 'identify',
    phonetic: '/aɪˈdentɪfaɪ/',
    meanings: [{ pos: 'v.', zh: '识别；认出；确定；发现' }],
    examples: [
      { en: 'Reviewing mistakes helps identify weak areas quickly.', zh: '复习错题有助于快速找出薄弱环节。' },
    ],
  },
  illustrate: {
    word: 'illustrate',
    phonetic: '/ˈɪləstreɪt/',
    meanings: [{ pos: 'v.', zh: '说明；阐明；给……加插图' }],
    examples: [
      { en: 'Example sentences clearly illustrate how a word is used.', zh: '例句清楚地说明了一个单词的用法。' },
    ],
  },
  immerse: {
    word: 'immerse',
    phonetic: '/ɪˈmɜːrs/',
    meanings: [{ pos: 'v.', zh: '沉浸；使专心于；浸入' }],
    examples: [
      { en: 'Immerse yourself in English articles and podcasts.', zh: '让自己沉浸在英文文章和播客中。' },
    ],
  },
  impact: {
    word: 'impact',
    phonetic: '/ˈɪmpækt/',
    meanings: [
      { pos: 'n.', zh: '影响；冲击；作用' },
      { pos: 'v.', zh: '影响；冲击' },
    ],
    examples: [
      { en: 'Small daily habits have a huge impact over a year.', zh: '小小的日常习惯在一年后会产生巨大影响。' },
    ],
  },
  implement: {
    word: 'implement',
    phonetic: '/ˈɪmplɪment/',
    meanings: [{ pos: 'v.', zh: '实施；执行；落实' }],
    examples: [
      { en: 'The team will implement the new design next week.', zh: '团队将在下周实施新设计。' },
    ],
  },
  inevitable: {
    word: 'inevitable',
    phonetic: '/ɪnˈevɪtəbl/',
    meanings: [{ pos: 'adj.', zh: '不可避免的；必然发生的' }],
    examples: [
      { en: 'Making mistakes is an inevitable part of learning.', zh: '犯错是学习过程中不可避免的一部分。' },
    ],
  },
  innovate: {
    word: 'innovate',
    phonetic: '/ˈɪnəveɪt/',
    meanings: [{ pos: 'v.', zh: '创新；革新；改革' }],
    examples: [
      { en: 'Companies must continually innovate to stay competitive.', zh: '企业必须不断创新才能保持竞争力。' },
    ],
  },
  insight: {
    word: 'insight',
    phonetic: '/ˈɪnsaɪt/',
    meanings: [{ pos: 'n.', zh: '洞察力；见解；深刻理解' }],
    examples: [
      { en: 'Her essay offers fresh insight into modern education.', zh: '她的文章对现代教育提供了独到的见解。' },
    ],
  },
  inspire: {
    word: 'inspire',
    phonetic: '/ɪnˈspaɪər/',
    meanings: [{ pos: 'v.', zh: '激励；鼓舞；启发；赋予灵感' }],
    examples: [
      { en: 'Great stories inspire people to aim higher.', zh: '好故事能激励人们追求更高的目标。' },
    ],
  },
  integrate: {
    word: 'integrate',
    phonetic: '/ˈɪntɪɡreɪt/',
    meanings: [{ pos: 'v.', zh: '整合；融合；使成为一体' }],
    examples: [
      { en: 'Try to integrate newly learned words into your writing.', zh: '试着把新学的单词融入到你的写作中。' },
    ],
  },
  integrity: {
    word: 'integrity',
    phonetic: '/ɪnˈteɡrəti/',
    meanings: [{ pos: 'n.', zh: '正直；诚实；完整性' }],
    examples: [
      { en: 'He is widely respected for his honesty and integrity.', zh: '他因诚实正直而广受尊敬。' },
    ],
  },
  interpret: {
    word: 'interpret',
    phonetic: '/ɪnˈtɜːrprət/',
    meanings: [{ pos: 'v.', zh: '解释；理解；口译' }],
    examples: [
      { en: 'Different readers may interpret the poem in different ways.', zh: '不同的读者可能对这首诗有不同的解读。' },
    ],
  },
  intricate: {
    word: 'intricate',
    phonetic: '/ˈɪntrɪkət/',
    meanings: [{ pos: 'adj.', zh: '错综复杂的；精细的；难解的' }],
    examples: [
      { en: 'The watchmaker repaired the intricate mechanism with care.', zh: '钟表匠小心翼翼地修好了精密的机械结构。' },
    ],
  },
  intuitive: {
    word: 'intuitive',
    phonetic: '/ɪnˈtuːɪtɪv/',
    meanings: [{ pos: 'adj.', zh: '直观的；直觉的；易懂的' }],
    examples: [
      { en: 'Good software should feel intuitive from the first click.', zh: '优秀的软件应该从第一次点击起就让人觉得直观易用。' },
    ],
  },
  journey: {
    word: 'journey',
    phonetic: '/ˈdʒɜːrni/',
    meanings: [{ pos: 'n.', zh: '旅程；旅行；历程' }],
    examples: [
      { en: 'Learning a language is a rewarding lifelong journey.', zh: '学习语言是一段收获满满的终身旅程。' },
    ],
  },
  justify: {
    word: 'justify',
    phonetic: '/ˈdʒʌstɪfaɪ/',
    meanings: [{ pos: 'v.', zh: '证明……有理；为……辩护' }],
    examples: [
      { en: 'The strong results clearly justify the extra effort.', zh: '出色的结果充分证明了额外的努力是值得的。' },
    ],
  },
  knowledge: {
    word: 'knowledge',
    phonetic: '/ˈnɑːlɪdʒ/',
    meanings: [{ pos: 'n.', zh: '知识；学识；了解' }],
    examples: [
      { en: 'Sharing knowledge multiplies its value.', zh: '分享知识会让它的价值成倍增长。' },
    ],
  },
  landscape: {
    word: 'landscape',
    phonetic: '/ˈlændskeɪp/',
    meanings: [{ pos: 'n.', zh: '风景；地貌；格局' }],
    examples: [
      { en: 'Snow covered the mountain landscape in quiet white.', zh: '白雪将山间风景覆盖成一片宁静的洁白。' },
    ],
  },
  legacy: {
    word: 'legacy',
    phonetic: '/ˈleɡəsi/',
    meanings: [{ pos: 'n.', zh: '遗产；遗留物；传承' }],
    examples: [
      { en: 'The scientist left a lasting legacy of discovery.', zh: '这位科学家留下了影响深远的科学遗产。' },
    ],
  },
  leverage: {
    word: 'leverage',
    phonetic: '/ˈlevərɪdʒ/',
    meanings: [
      { pos: 'v.', zh: '充分利用；借助' },
      { pos: 'n.', zh: '杠杆作用；影响力' },
    ],
    examples: [
      { en: 'Leverage spaced repetition to remember words with less effort.', zh: '利用间隔重复，用更少的精力记住更多单词。' },
    ],
  },
  lucid: {
    word: 'lucid',
    phonetic: '/ˈluːsɪd/',
    meanings: [{ pos: 'adj.', zh: '清晰易懂的；头脑清醒的；明澈的' }],
    examples: [
      { en: 'The professor gave a lucid explanation of quantum theory.', zh: '教授对量子理论做出了清晰易懂的解释。' },
    ],
  },
  magnificent: {
    word: 'magnificent',
    phonetic: '/mæɡˈnɪfɪsnt/',
    meanings: [{ pos: 'adj.', zh: '壮丽的；宏伟的；极好的' }],
    examples: [
      { en: 'We watched a magnificent sunrise from the summit.', zh: '我们在山顶观看了壮丽的日出。' },
    ],
  },
  maintain: {
    word: 'maintain',
    phonetic: '/meɪnˈteɪn/',
    meanings: [{ pos: 'v.', zh: '维持；保持；保养；坚持认为' }],
    examples: [
      { en: 'It is easier to maintain a habit than to restart one.', zh: '保持一个习惯比重新开始更容易。' },
    ],
  },
  master: {
    word: 'master',
    phonetic: '/ˈmæstər/',
    meanings: [
      { pos: 'v.', zh: '精通；掌握；控制' },
      { pos: 'n.', zh: '大师；主人；硕士' },
    ],
    examples: [
      { en: 'Reviewing regularly helps you master every tricky word.', zh: '定期复习能帮你掌握每一个难词。' },
    ],
  },
  memory: {
    word: 'memory',
    phonetic: '/ˈmeməri/',
    meanings: [{ pos: 'n.', zh: '记忆；记忆力；回忆；内存' }],
    examples: [
      { en: 'Testing yourself strengthens memory far more than rereading.', zh: '自我测验比反复重读更能强化记忆。' },
    ],
  },
  meticulous: {
    word: 'meticulous',
    phonetic: '/məˈtɪkjələs/',
    meanings: [{ pos: 'adj.', zh: '一丝不苟的；极其细致的' }],
    examples: [
      { en: 'She kept meticulous notes throughout the semester.', zh: '她整个学期都记着一丝不苟的笔记。' },
    ],
  },
  milestone: {
    word: 'milestone',
    phonetic: '/ˈmaɪlstoʊn/',
    meanings: [{ pos: 'n.', zh: '里程碑；重要阶段；转折点' }],
    examples: [
      { en: 'Mastering your first 500 words is an exciting milestone.', zh: '掌握前 500 个单词是一个令人振奋的里程碑。' },
    ],
  },
  momentum: {
    word: 'momentum',
    phonetic: '/moʊˈmentəm/',
    meanings: [{ pos: 'n.', zh: '动力；势头；动量' }],
    examples: [
      { en: 'Once you build momentum, studying every day feels natural.', zh: '一旦养成势头，每天学习就会变得顺理成章。' },
    ],
  },
  motivate: {
    word: 'motivate',
    phonetic: '/ˈmoʊtɪveɪt/',
    meanings: [{ pos: 'v.', zh: '激励；激发；促使' }],
    examples: [
      { en: 'Seeing your progress chart can motivate you to continue.', zh: '看到自己的进步曲线能激励你坚持下去。' },
    ],
  },
  navigate: {
    word: 'navigate',
    phonetic: '/ˈnævɪɡeɪt/',
    meanings: [{ pos: 'v.', zh: '导航；航行；应对；浏览' }],
    examples: [
      { en: 'Clear menus make the app easy to navigate.', zh: '清晰的菜单让这个应用很容易浏览操作。' },
    ],
  },
  negotiate: {
    word: 'negotiate',
    phonetic: '/nɪˈɡoʊʃieɪt/',
    meanings: [{ pos: 'v.', zh: '谈判；协商；顺利通过' }],
    examples: [
      { en: 'Both sides met to negotiate a fair agreement.', zh: '双方会面协商达成一项公平协议。' },
    ],
  },
  nuance: {
    word: 'nuance',
    phonetic: '/ˈnuːɑːns/',
    meanings: [{ pos: 'n.', zh: '细微差别；微妙之处' }],
    examples: [
      { en: 'Context helps you grasp the nuance between synonyms.', zh: '语境能帮你把握近义词之间的细微差别。' },
    ],
  },
  nurture: {
    word: 'nurture',
    phonetic: '/ˈnɜːrtʃər/',
    meanings: [{ pos: 'v.', zh: '培养；养育；滋养' }],
    examples: [
      { en: 'Parents and teachers work together to nurture young talent.', zh: '家长和老师共同努力培养年轻人才。' },
    ],
  },
  objective: {
    word: 'objective',
    phonetic: '/əbˈdʒektɪv/',
    meanings: [
      { pos: 'n.', zh: '目标；目的' },
      { pos: 'adj.', zh: '客观的；不带偏见的' },
    ],
    examples: [
      { en: 'Our main objective is steady vocabulary growth.', zh: '我们的主要目标是稳步提升词汇量。' },
    ],
  },
  observe: {
    word: 'observe',
    phonetic: '/əbˈzɜːrv/',
    meanings: [{ pos: 'v.', zh: '观察；注意到；遵守' }],
    examples: [
      { en: 'Observe how native speakers use phrasal verbs.', zh: '观察母语者是如何使用短语动词的。' },
    ],
  },
  obstacle: {
    word: 'obstacle',
    phonetic: '/ˈɑːbstəkl/',
    meanings: [{ pos: 'n.', zh: '障碍；阻力；绊脚石' }],
    examples: [
      { en: 'Patience turns every obstacle into a stepping stone.', zh: '耐心能把每一个障碍变成垫脚石。' },
    ],
  },
  obtain: {
    word: 'obtain',
    phonetic: '/əbˈteɪn/',
    meanings: [{ pos: 'v.', zh: '获得；得到；取得' }],
    examples: [
      { en: 'You can obtain detailed definitions with a single search.', zh: '只需一次搜索你就能获取详尽的释义。' },
    ],
  },
  optimistic: {
    word: 'optimistic',
    phonetic: '/ˌɑːptɪˈmɪstɪk/',
    meanings: [{ pos: 'adj.', zh: '乐观的；抱有希望的' }],
    examples: [
      { en: 'She stayed optimistic even when progress felt slow.', zh: '即使进展感觉缓慢，她依然保持乐观。' },
    ],
  },
  overcome: {
    word: 'overcome',
    phonetic: '/ˌoʊvərˈkʌm/',
    meanings: [{ pos: 'v.', zh: '克服；战胜；解决' }],
    examples: [
      { en: 'Repetition helps overcome the forgetting curve.', zh: '重复复习有助于克服遗忘曲线。' },
    ],
  },
  paradigm: {
    word: 'paradigm',
    phonetic: '/ˈpærədaɪm/',
    meanings: [{ pos: 'n.', zh: '范式；典范；模式' }],
    examples: [
      { en: 'Artificial intelligence introduced a new computing paradigm.', zh: '人工智能引入了一种全新的计算范式。' },
    ],
  },
  patience: {
    word: 'patience',
    phonetic: '/ˈpeɪʃns/',
    meanings: [{ pos: 'n.', zh: '耐心；忍耐力；毅力' }],
    examples: [
      { en: 'Building a rich vocabulary rewards patience.', zh: '积累丰富的词汇会回报你的耐心。' },
    ],
  },
  perceive: {
    word: 'perceive',
    phonetic: '/pərˈsiːv/',
    meanings: [{ pos: 'v.', zh: '感知；察觉；理解；看待' }],
    examples: [
      { en: 'How we perceive challenges affects how we respond to them.', zh: '我们如何看待挑战会影响我们应对挑战的方式。' },
    ],
  },
  persevere: {
    word: 'persevere',
    phonetic: '/ˌpɜːrsəˈvɪr/',
    meanings: [{ pos: 'v.', zh: '坚持不懈；锲而不舍；毅然坚持' }],
    examples: [
      { en: 'Those who persevere eventually see remarkable results.', zh: '坚持不懈的人终会看到显著成果。' },
    ],
  },
  perspective: {
    word: 'perspective',
    phonetic: '/pərˈspektɪv/',
    meanings: [{ pos: 'n.', zh: '视角；观点；透视法；前景' }],
    examples: [
      { en: 'Stepping back gives you a clearer perspective.', zh: '退一步看会给你更清晰的视角。' },
    ],
  },
  phenomenon: {
    word: 'phenomenon',
    phonetic: '/fəˈnɑːmɪnən/',
    meanings: [{ pos: 'n.', zh: '现象；奇迹；非凡的人或事' }],
    examples: [
      { en: 'The aurora is a breathtaking natural phenomenon.', zh: '极光是一种令人叹为观止的自然现象。' },
    ],
  },
  pioneer: {
    word: 'pioneer',
    phonetic: '/ˌpaɪəˈnɪr/',
    meanings: [
      { pos: 'n.', zh: '先驱；开拓者；先锋' },
      { pos: 'v.', zh: '开创；倡导' },
    ],
    examples: [
      { en: 'She was a pioneer in modern computer science.', zh: '她是现代计算机科学的先驱。' },
    ],
  },
  potential: {
    word: 'potential',
    phonetic: '/pəˈtenʃl/',
    meanings: [
      { pos: 'n.', zh: '潜力；潜能' },
      { pos: 'adj.', zh: '潜在的；可能的' },
    ],
    examples: [
      { en: 'Every learner has enormous potential to improve.', zh: '每位学习者都有巨大的提升潜力。' },
    ],
  },
  practical: {
    word: 'practical',
    phonetic: '/ˈpræktɪkl/',
    meanings: [{ pos: 'adj.', zh: '实用的；实际的；切实可行的' }],
    examples: [
      { en: 'Start by memorizing practical words you can use right away.', zh: '先从能立刻派上用场的实用单词背起。' },
    ],
  },
  precise: {
    word: 'precise',
    phonetic: '/prɪˈsaɪs/',
    meanings: [{ pos: 'adj.', zh: '精确的；严谨的；恰好的' }],
    examples: [
      { en: 'Good translators look for the most precise word.', zh: '优秀的译者会寻找最精准的措辞。' },
    ],
  },
  predict: {
    word: 'predict',
    phonetic: '/prɪˈdɪkt/',
    meanings: [{ pos: 'v.', zh: '预测；预言；预报' }],
    examples: [
      { en: 'It is hard to predict the weather in the mountains.', zh: '山区的天气很难预测。' },
    ],
  },
  preserve: {
    word: 'preserve',
    phonetic: '/prɪˈzɜːrv/',
    meanings: [{ pos: 'v.', zh: '保护；保存；维护' }],
    examples: [
      { en: 'Museums work hard to preserve historical artifacts.', zh: '博物馆致力于保护历史文物。' },
    ],
  },
  priority: {
    word: 'priority',
    phonetic: '/praɪˈɔːrəti/',
    meanings: [{ pos: 'n.', zh: '优先事项；优先权；重点' }],
    examples: [
      { en: 'Reviewing difficult words should be your top priority.', zh: '复习难词应该是你的首要任务。' },
    ],
  },
  profound: {
    word: 'profound',
    phonetic: '/prəˈfaʊnd/',
    meanings: [{ pos: 'adj.', zh: '深刻的；深远的；深厚的' }],
    examples: [
      { en: 'That single book had a profound influence on his life.', zh: '那本书对他的一生产生了深远的影响。' },
    ],
  },
  progress: {
    word: 'progress',
    phonetic: '/ˈprɑːɡres/',
    meanings: [
      { pos: 'n.', zh: '进步；进展；前进' },
      { pos: 'v.', zh: '前进；进步；发展' },
    ],
    examples: [
      { en: 'Even modest daily progress adds up quickly.', zh: '哪怕每天只进步一点点，积累起来也很快。' },
    ],
  },
  prominent: {
    word: 'prominent',
    phonetic: '/ˈprɑːmɪnənt/',
    meanings: [{ pos: 'adj.', zh: '著名的；突出的；显眼的' }],
    examples: [
      { en: 'She became a prominent voice in environmental research.', zh: '她成为环境研究领域的知名学者。' },
    ],
  },
  pursue: {
    word: 'pursue',
    phonetic: '/pərˈsuː/',
    meanings: [{ pos: 'v.', zh: '追求；追逐；从事；贯彻' }],
    examples: [
      { en: 'He decided to pursue a degree in linguistics.', zh: '他决定攻读语言学学位。' },
    ],
  },
  recall: {
    word: 'recall',
    phonetic: '/rɪˈkɔːl/',
    meanings: [
      { pos: 'v.', zh: '回忆起；回想；召回' },
      { pos: 'n.', zh: '记忆力；回忆；召回' },
    ],
    examples: [
      { en: 'Try to recall the Chinese meaning before checking the answer.', zh: '在看答案前先试着回忆汉语意思。' },
    ],
  },
  recognize: {
    word: 'recognize',
    phonetic: '/ˈrekəɡnaɪz/',
    meanings: [{ pos: 'v.', zh: '认出；识别；承认；认可' }],
    examples: [
      { en: 'Soon you will recognize these words at a single glance.', zh: '很快你就能一眼认出这些单词。' },
    ],
  },
  refine: {
    word: 'refine',
    phonetic: '/rɪˈfaɪn/',
    meanings: [{ pos: 'v.', zh: '改进；精炼；完善' }],
    examples: [
      { en: 'Feedback helps us continuously refine the product.', zh: '反馈帮助我们不断打磨完善产品。' },
    ],
  },
  reflect: {
    word: 'reflect',
    phonetic: '/rɪˈflekt/',
    meanings: [{ pos: 'v.', zh: '反映；反射；反思；深思' }],
    examples: [
      { en: 'Take a moment to reflect on what you learned today.', zh: '花点时间反思一下今天学到的内容。' },
    ],
  },
  reliable: {
    word: 'reliable',
    phonetic: '/rɪˈlaɪəbl/',
    meanings: [{ pos: 'adj.', zh: '可靠的；可信赖的；稳健的' }],
    examples: [
      { en: 'A reliable dictionary is every learner’s best companion.', zh: '一本可靠的词典是每位学习者最好的伙伴。' },
    ],
  },
  remarkable: {
    word: 'remarkable',
    phonetic: '/rɪˈmɑːrkəbl/',
    meanings: [{ pos: 'adj.', zh: '非凡的；卓越的；引人注目的' }],
    examples: [
      { en: 'She made remarkable progress in just three months.', zh: '她在短短三个月内取得了显著进步。' },
    ],
  },
  resilient: {
    word: 'resilient',
    phonetic: '/rɪˈzɪliənt/',
    meanings: [{ pos: 'adj.', zh: '有韧性的；能迅速恢复的；适应力强的' }],
    examples: [
      { en: 'Resilient learners treat setbacks as useful feedback.', zh: '有韧性的学习者会把挫折当作有用的反馈。' },
    ],
  },
  resolve: {
    word: 'resolve',
    phonetic: '/rɪˈzɑːlv/',
    meanings: [
      { pos: 'v.', zh: '解决；下定决心；化解' },
      { pos: 'n.', zh: '决心；坚定意志' },
    ],
    examples: [
      { en: 'Calm communication can resolve most misunderstandings.', zh: '冷静沟通能够化解大多数误解。' },
    ],
  },
  retain: {
    word: 'retain',
    phonetic: '/rɪˈteɪn/',
    meanings: [{ pos: 'v.', zh: '保留；记住；保持' }],
    examples: [
      { en: 'Multiple-choice quizzes help you retain new vocabulary.', zh: '选择题测验能帮你牢牢记住新词汇。' },
    ],
  },
  reveal: {
    word: 'reveal',
    phonetic: '/rɪˈviːl/',
    meanings: [{ pos: 'v.', zh: '揭示；透露；展现' }],
    examples: [
      { en: 'The data revealed a clear improvement in accuracy.', zh: '数据显示准确率有了明显提升。' },
    ],
  },
  serendipity: {
    word: 'serendipity',
    phonetic: '/ˌserənˈdɪpəti/',
    meanings: [{ pos: 'n.', zh: '意外发现珍奇事物的运气；机缘巧合；不期而遇的美好' }],
    examples: [
      { en: 'Finding that rare book in a tiny alley was pure serendipity.', zh: '在一条小巷里找到那本珍本纯属机缘巧合。' },
    ],
  },
  significant: {
    word: 'significant',
    phonetic: '/sɪɡˈnɪfɪkənt/',
    meanings: [{ pos: 'adj.', zh: '重大的；显著的；有意义的' }],
    examples: [
      { en: 'There was a significant increase in reading speed.', zh: '阅读速度有了显著提高。' },
    ],
  },
  simplify: {
    word: 'simplify',
    phonetic: '/ˈsɪmplɪfaɪ/',
    meanings: [{ pos: 'v.', zh: '简化；使简明；使易懂' }],
    examples: [
      { en: 'Good design aims to simplify everyday tasks.', zh: '好的设计旨在简化日常任务。' },
    ],
  },
  solitude: {
    word: 'solitude',
    phonetic: '/ˈsɑːlɪtuːd/',
    meanings: [{ pos: 'n.', zh: '独处；清静；幽居' }],
    examples: [
      { en: 'He enjoys an hour of quiet solitude each morning.', zh: '他喜欢每天早晨享受一小时安静的独处时光。' },
    ],
  },
  sophisticated: {
    word: 'sophisticated',
    phonetic: '/səˈfɪstɪkeɪtɪd/',
    meanings: [{ pos: 'adj.', zh: '精密的；复杂的；老练的；高雅的' }],
    examples: [
      { en: 'Modern telescopes use sophisticated optical systems.', zh: '现代望远镜采用精密的光学系统。' },
    ],
  },
  spontaneous: {
    word: 'spontaneous',
    phonetic: '/spɑːnˈteɪniəs/',
    meanings: [{ pos: 'adj.', zh: '自发的；即兴的；自然流露的' }],
    examples: [
      { en: 'The audience burst into spontaneous applause.', zh: '观众自发地爆发出热烈掌声。' },
    ],
  },
  strategy: {
    word: 'strategy',
    phonetic: '/ˈstrætədʒi/',
    meanings: [{ pos: 'n.', zh: '策略；战略；规划' }],
    examples: [
      { en: 'Reviewing right before bed is a smart memory strategy.', zh: '睡前复习是一种聪明的记忆策略。' },
    ],
  },
  subtle: {
    word: 'subtle',
    phonetic: '/ˈsʌtl/',
    meanings: [{ pos: 'adj.', zh: '微妙的；细微的；含蓄的；精妙的' }],
    examples: [
      { en: 'Notice the subtle shift in tone in the final paragraph.', zh: '注意最后一段语气的微妙变化。' },
    ],
  },
  sufficient: {
    word: 'sufficient',
    phonetic: '/səˈfɪʃnt/',
    meanings: [{ pos: 'adj.', zh: '充分的；足够的' }],
    examples: [
      { en: 'Fifteen minutes a day is sufficient to build a habit.', zh: '每天十五分钟足以养成一个习惯。' },
    ],
  },
  sustain: {
    word: 'sustain',
    phonetic: '/səˈsteɪn/',
    meanings: [{ pos: 'v.', zh: '维持；支撑；保持；经受' }],
    examples: [
      { en: 'Small wins help sustain motivation over the long term.', zh: '小小的胜利有助于长期维持动力。' },
    ],
  },
  synthesize: {
    word: 'synthesize',
    phonetic: '/ˈsɪnθəsaɪz/',
    meanings: [{ pos: 'v.', zh: '综合；合成；整合' }],
    examples: [
      { en: 'Good essays synthesize ideas from multiple sources.', zh: '好文章会综合来自多个来源的观点。' },
    ],
  },
  tangible: {
    word: 'tangible',
    phonetic: '/ˈtændʒəbl/',
    meanings: [{ pos: 'adj.', zh: '有形的；切实的；可感知的' }],
    examples: [
      { en: 'Finishing a whole notebook brings a tangible sense of achievement.', zh: '学完一整本单词本会带来切实的成就感。' },
    ],
  },
  tenacious: {
    word: 'tenacious',
    phonetic: '/təˈneɪʃəs/',
    meanings: [{ pos: 'adj.', zh: '顽强的；坚持不懈的；坚韧的' }],
    examples: [
      { en: 'A tenacious spirit helps you break through plateaus.', zh: '顽强的精神能帮你突破瓶颈期。' },
    ],
  },
  thrive: {
    word: 'thrive',
    phonetic: '/θraɪv/',
    meanings: [{ pos: 'v.', zh: '茁壮成长；兴旺；蓬勃发展' }],
    examples: [
      { en: 'Curiosity helps students thrive in any subject.', zh: '好奇心帮助学生在任何学科中茁壮成长。' },
    ],
  },
  tranquil: {
    word: 'tranquil',
    phonetic: '/ˈtræŋkwɪl/',
    meanings: [{ pos: 'adj.', zh: '宁静的；平静的；安详的' }],
    examples: [
      { en: 'The lake looked completely tranquil at dawn.', zh: '黎明时的湖面显得无比宁静。' },
    ],
  },
  transform: {
    word: 'transform',
    phonetic: '/trænsˈfɔːrm/',
    meanings: [{ pos: 'v.', zh: '改变；转变；改造' }],
    examples: [
      { en: 'Reading daily can transform the way you think and write.', zh: '每天阅读可以彻底改变你的思维和写作方式。' },
    ],
  },
  transparent: {
    word: 'transparent',
    phonetic: '/trænsˈpærənt/',
    meanings: [{ pos: 'adj.', zh: '透明的；清晰的；公开坦诚的' }],
    examples: [
      { en: 'The mountain stream was crystal clear and transparent.', zh: '山间溪流清澈见底、晶莹透明。' },
    ],
  },
  ubiquitous: {
    word: 'ubiquitous',
    phonetic: '/juːˈbɪkwɪtəs/',
    meanings: [{ pos: 'adj.', zh: '无处不在的；随处可见的' }],
    examples: [
      { en: 'Smartphones have become ubiquitous in daily life.', zh: '智能手机在日常生活中已变得无处不在。' },
    ],
  },
  ultimate: {
    word: 'ultimate',
    phonetic: '/ˈʌltɪmət/',
    meanings: [{ pos: 'adj.', zh: '最终的；终极的；根本的' }],
    examples: [
      { en: 'The ultimate goal of memorizing words is fluent communication.', zh: '记单词的最终目标是流利沟通。' },
    ],
  },
  understand: {
    word: 'understand',
    phonetic: '/ˌʌndərˈstænd/',
    meanings: [{ pos: 'v.', zh: '理解；明白；懂得' }],
    examples: [
      { en: 'Reading the example sentence helps you understand the nuance.', zh: '读一读例句能帮你理解其中的微妙含义。' },
    ],
  },
  unique: {
    word: 'unique',
    phonetic: '/juːˈniːk/',
    meanings: [{ pos: 'adj.', zh: '独特的；独一无二的；特有的' }],
    examples: [
      { en: 'Every language offers a unique window into human culture.', zh: '每一种语言都为人类文化打开了一扇独特的窗口。' },
    ],
  },
  versatile: {
    word: 'versatile',
    phonetic: '/ˈvɜːrsətl/',
    meanings: [{ pos: 'adj.', zh: '多才多艺的；多功能的；用途广泛的' }],
    examples: [
      { en: '“Get” is one of the most versatile verbs in English.', zh: '“Get”是英语中用途最广泛的动词之一。' },
    ],
  },
  vibrant: {
    word: 'vibrant',
    phonetic: '/ˈvaɪbrənt/',
    meanings: [{ pos: 'adj.', zh: '充满活力的；生机勃勃的；鲜艳的' }],
    examples: [
      { en: 'The night market was vibrant with music and aroma.', zh: '夜市里音乐萦绕、香气扑鼻，充满生机与活力。' },
    ],
  },
  vision: {
    word: 'vision',
    phonetic: '/ˈvɪʒn/',
    meanings: [{ pos: 'n.', zh: '视力；视野；愿景；远见' }],
    examples: [
      { en: 'A clear vision keeps you steady during hard times.', zh: '清晰的愿景让你在困难时期保持坚定。' },
    ],
  },
  vital: {
    word: 'vital',
    phonetic: '/ˈvaɪtl/',
    meanings: [{ pos: 'adj.', zh: '至关重要的；必不可少的；充满生机的' }],
    examples: [
      { en: 'Consistent review plays a vital role in vocabulary retention.', zh: '持续复习在词汇记忆保持中起着至关重要的作用。' },
    ],
  },
  vivid: {
    word: 'vivid',
    phonetic: '/ˈvɪvɪd/',
    meanings: [{ pos: 'adj.', zh: '生动的；鲜明的；逼真的' }],
    examples: [
      { en: 'Creating a vivid mental image makes words unforgettable.', zh: '在脑海中构建生动的画面能让单词难以忘怀。' },
    ],
  },
  vocabulary: {
    word: 'vocabulary',
    phonetic: '/voʊˈkæbjəleri/',
    meanings: [{ pos: 'n.', zh: '词汇；词汇量；词表' }],
    examples: [
      { en: 'A growing vocabulary opens the door to richer reading.', zh: '不断增长的词汇量为更丰富的阅读打开大门。' },
    ],
  },
  wisdom: {
    word: 'wisdom',
    phonetic: '/ˈwɪzdəm/',
    meanings: [{ pos: 'n.', zh: '智慧；才智；明智' }],
    examples: [
      { en: 'True wisdom grows from curiosity and reflection.', zh: '真正的智慧源于好奇与反思。' },
    ],
  },
  wonder: {
    word: 'wonder',
    phonetic: '/ˈwʌndər/',
    meanings: [
      { pos: 'v.', zh: '想知道；感到惊讶；疑惑' },
      { pos: 'n.', zh: '奇迹；惊奇；奇观' },
    ],
    examples: [
      { en: 'I wonder how many words I can master this month.', zh: '我想知道这个月我能掌握多少个单词。' },
    ],
  },
};

const STARTER_WORDS = [
  'ephemeral',
  'serendipity',
  'resilient',
  'meticulous',
  'eloquent',
  'ubiquitous',
  'concise',
  'catalyst',
  'nuance',
  'diligent',
  'vivid',
  'crucial',
];

  return { BUILTIN_DICT, STARTER_WORDS };
});
