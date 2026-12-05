/**
 * ZY_English Small Essay Minimalist System Dataset
 * 南萧极简考研 · 小作文套路与语料体系（by Camellia, 南萧极简考研团队）
 * Color markup tokens:
 * - {k:...} : 固定句架（黑色加粗）
 * - {b:...} : 功能词块 / 句内可选项 / 固定收尾或分支句（蓝色加粗）
 * - {r:...} : 结合题干或语料填入的具体内容（红色加粗）
 */
(function(window) {
  'use strict';

  const BOOKENDS = {
    title: '2.1 考研英语（一）&（二）给朋友写信 · 首尾段',
    intro: '书信第一段写 1—2句话（约20—30词）交代背景并点明来意，第三段固定写 2句话（约20词）自然收尾；配合中间第二段，全篇约 100—115词。表中提供速通版与进阶版两套写法，每个模板表上方均附有整段拼接示例，备考时根据个人基础选定一套背熟即可。',
    legend: {
      k: '固定句架（含称呼与落款）',
      b: '功能词块或句内 / 可选项',
      r: '结合题干填入的具体事项'
    },
    salutations: [
      {
        target: '写给朋友／同学／亲属',
        salutation: '{k:Dear }{r:Jack / Paul / John / Cousin}{k:,}（题干有名字直接抄；未给名字写 {k:Dear Friend,}）',
        salutationCn: '亲爱的杰克／保罗／约翰／表亲： ／ 亲爱的朋友：',
        closing: '{k:Yours sincerely,}\n{k:Li Ming}',
        closingCn: '谨上，\n李明',
        notes: '称呼顶格写，末尾用英文逗号；落款仅 {k:Yours} 首字母大写，{k:sincerely} 小写并加逗号；署名按题干要求写（通常为 {k:Li Ming}，个别早年真题为 {k:Zhang Wei}）。'
      },
      {
        target: '写给教授／外教／校长',
        salutation: '{k:Dear }{b:Professor }{r:Smith / Williams}{k:,} ／ {k:Dear Mr. President,}',
        salutationCn: '尊敬的史密斯／威廉姆斯教授： ／ 尊敬的校长先生：',
        closing: '{k:Yours sincerely,}\n{k:Li Ming}',
        closingCn: '谨上，\n李明',
        notes: '{k:Professor} 首字母大写（注意拼写为 1 个 f、2 个 s），后接姓氏；写给大学校长用 {k:Dear Mr. President,}。'
      },
      {
        target: '写给群体（留学生／全班／社团）',
        salutation: '{k:Dear Friends,} ／ {k:Dear Classmates,} ／ {k:Dear Club Members,}',
        salutationCn: '亲爱的朋友们： ／ 亲爱的同学们： ／ 亲爱的社团成员们：',
        closing: '{k:Yours sincerely,}\n{k:Li Ming}',
        closingCn: '谨上，\n李明',
        notes: '写给群体时名词用复数，每个实词首字母大写（如 {k:Friends / Classmates / Club Members}）。'
      },
      {
        target: '写给机构／客服（投诉／申请／未知收信人）',
        salutation: '{k:Dear Sir or Madam,}',
        salutationCn: '尊敬的先生或女士：',
        closing: '{k:Yours sincerely,}\n{k:Li Ming}',
        closingCn: '谨上，\n李明',
        notes: '中间连词 {k:or} 小写，{k:Sir} 与 {k:Madam} 首字母大写并用单数。'
      }
    ],
    p1: {
      examples: {
        fast: {
          label: '速通版拼接示例',
          text: '{k:I am writing to }{b:[目的词块1] }{r:[事项1]}{b: (and [目的词块2] }{r:[事项2]}{b:)}.',
          cn: '我写信是为了［目的1］［事项1］（并［目的2］［事项2］）。'
        },
        advanced: {
          label: '进阶版拼接示例（以回复来信为例）',
          text: '{k:Thank you for }{b:your email about / your inquiry about / your invitation to / your offer to help with / your congratulations on / sharing }{r:[对方来信或分享事项]}. {k:I am writing this letter to }{b:[目的词块1] }{r:[事项1]}{b: (and [目的词块2] }{r:[事项2]}{b:)}.',
          cn: '感谢你发来的关于［某事］的邮件／关于［某事］的咨询／对［某事］的邀请／愿意帮忙［某事］的好意／对［某事］的祝贺／分享的［某事物］。我写这封信是为了［目的1］［事项1］（并［目的2］［事项2］）。'
        }
      },
      patterns: [
        {
          scene: '模式1 · 主动写信',
          sceneSub: '（发起邀请、提建议、推荐、致歉、致谢）',
          fast: '{k:I am writing to }{b:[目的词块1] }{r:[事项1]}{b: (and [目的词块2] }{r:[事项2]}{b:)}.',
          fastCn: '我写信是为了［目的1］［事项1］（并［目的2］［事项2］）。',
          advanced: '{b:On behalf of }{r:[组织, 如 the Students\' Union / our class committee]}{b: / As }{r:[身份, 如 your team partner / the organizer / a student of our university]}, {k:I am writing this letter to }{b:[目的词块1] }{r:[事项1]}{b: (and [目的词块2] }{r:[事项2]}{b:)}.',
          advancedCn: '谨代表［组织，如学生会／班委会］／作为［身份，如你的队友／组织者／我校学生］，我写这封信是为了［目的1］［事项1］（并［目的2］［事项2］）。',
          notes: '注意 {k:writing} 只有 1 个 t。单任务去掉括号部分，双任务用 {k:and} 连接两个目的词块；代表组织用 {k:On behalf of}，个人身份用 {k:As}（给熟人谈日常私事可省去句首身份短语）。'
        },
        {
          scene: '模式2 · 回复来信',
          sceneSub: '（题干给出对方来信询问、邀请、帮忙筹备、祝贺或分享视频）',
          fast: '{k:I am writing to }{b:[目的词块1] }{r:[事项1]}{b: (and [目的词块2] }{r:[事项2]}{b:)}.',
          fastCn: '我写信是为了［目的1］［事项1］（并［目的2］［事项2］）。',
          advanced: '{k:Thank you for }{b:your email about / your inquiry about / your invitation to / your offer to help with / your congratulations on / sharing }{r:[对方来信或分享事项]}. {k:I am writing this letter to }{b:[目的词块1] }{r:[事项1]}{b: (and [目的词块2] }{r:[事项2]}{b:)}.',
          advancedCn: '感谢你发来的关于［某事］的邮件／关于［某事］的咨询／对［某事］的邀请／愿意帮忙［某事］的好意／对［某事］的祝贺／分享的［某事物］。我写这封信是为了［目的1］［事项1］（并［目的2］［事项2］）。',
          notes: '斜杠中按来信内容选 1 项：介词 {k:about / with / on} 后接名词或动名词（{k:-ing}）；{k:invitation to} 后接动词原形（如 {k:give a talk}）；{k:sharing} 后直接接名词（如 {k:the travel video}）。'
        },
        {
          scene: '模式3 · 先祝贺再提建议',
          sceneSub: '（祝贺毕业／考上大学并提建议）',
          fast: '{k:I am writing to }{b:congratulate you on }{r:[喜事, 如 your graduation] }{b:and put forward some suggestions on }{r:[事项]}.',
          fastCn: '我写信是为了祝贺你［喜事，如顺利毕业］，并就［事项］提出一些建议。',
          advanced: '{k:Congratulations on your }{r:[喜事名词, 如 graduation / admission to university]}{k:! I am writing this letter to }{b:put forward some suggestions on }{r:[事项]}.',
          advancedCn: '祝贺你［喜事，如顺利毕业／被大学录取］！我写这封信是为了就［事项］提出一些建议。',
          notes: '速通版用动词短语 {k:congratulate you on}；进阶版单独成句用复数名词 {k:Congratulations on your ...!}，句中已有 {k:your}，后面直接接喜事名词。'
        },
        {
          scene: '模式4 · 事务公函',
          sceneSub: '（投诉／申请／辞职，留作备选）',
          fast: '{k:I am writing to }{b:complain about / apply for the position of / resign from my position as }{r:[具体商品／岗位／职务]}.',
          fastCn: '我写信是为了投诉［商品］／申请［岗位］这一职位／辞去我所担任的［职务］一职。',
          advanced: '{b:As a regular customer / Having learned from your notice that volunteers are needed, }{k:I am writing this letter to }{b:bring to your attention a problem with / apply for the position of / formally resign from my position as }{r:[具体商品／岗位／职务]}.',
          advancedCn: '作为一名老顾客／从贵方通知中得知需要招募志愿者，我写这封信是为了向您反映［商品］存在的问题／申请［岗位］这一职位／正式辞去［职务］一职。',
          notes: '按信件类型三选一：投诉用 {k:As a regular customer ... problem with}，申请用 {k:Having learned ... apply for}，辞职直接从 {k:I am writing this letter to formally resign from...} 起笔。'
        }
      ],
      purposeChunks: [
        {
          purpose: '介绍情况／说明现状',
          expr: '{b:introduce }{r:[活动／手艺／家书／短剧／个人习惯]} ／ {b:explain whether }{r:[从句, 如 they are currently on public display]}',
          exprCn: '介绍［活动／手艺／家书／短剧／个人习惯］ ／ 说明［从句，如它们目前是否公开展出］',
          notes: '{k:introduce} 后直接接名词宾语（不加 about）；{k:explain whether} 后用陈述语序（如 {k:they are}）。'
        },
        {
          purpose: '提建议／交计划方案',
          expr: '{b:put forward some suggestions on }{r:[名词或-ing, 如 preparing your oral report]} ／ {b:put forward my plan for }{r:[调查／项目]} ／ {b:suggest }{r:[-ing, 如 meeting next month]}',
          exprCn: '就［准备口头报告等］提出一些建议 ／ 提交我关于［调查／项目］的计划 ／ 建议［下个月见面等］',
          notes: '介词 {k:on / for} 后接名词或动名词（{k:-ing}）；{k:suggest} 后接动名词（如 {k:suggest meeting}）。'
        },
        {
          purpose: '发出邀请／接受邀请',
          expr: '{b:extend you a sincere invitation to }{r:[动词原形, 如 join us / serve as a judge]} ／ {b:accept your invitation}',
          exprCn: '诚挚邀请你［加入我们／担任评委］ ／ 接受你的邀请',
          notes: '{k:invitation to} 后的 {k:to} 接动词原形；若题干为“接受邀请并介绍要点”，写 {k:accept your invitation and introduce ...}。'
        },
        {
          purpose: '推荐（书影／景点／展览／选题）',
          expr: '{b:wholeheartedly recommend }{r:[推荐对象, 如 the art exhibition / historical sites in our city]}',
          exprCn: '诚挚推荐［艺术展／我市历史名胜等］',
          notes: '注意 {k:recommend} 拼写（1 个 c、2 个 m），后直接接推荐对象；若带收信人，写 {k:recommend [某物] to you}。'
        },
        {
          purpose: '答疑／谈感受／咨询意见',
          expr: '{b:answer your questions about }{r:[项目]} ／ {b:share my impressions of }{r:[视频／作品]} ／ {b:ask for information about / your advice on / your views on }{r:[旅程／当地生活／方案]}',
          exprCn: '解答你关于［项目］的疑问 ／ 分享我对［视频／作品］的感想 ／ 咨询关于［旅程／当地生活／方案］的信息／你的建议／你的看法',
          notes: '{k:impressions / questions / views} 用复数；{k:information / advice} 为不可数名词，不加 -s；介词 {k:about / of / on} 后接名词或动名词。'
        },
        {
          purpose: '致谢／欢迎／致歉',
          expr: '{b:extend my sincere gratitude to you for }{r:[对方帮助, 如 your warm reception]} ／ {b:welcome you to }{r:[our university / China]} ／ {b:extend my sincere apologies for }{r:[过失或-ing, 如 having to cancel my visit]}',
          exprCn: '为［你的热情接待等］向你致以诚挚谢意 ／ 欢迎你来到［我校／中国］ ／ 为［不得不取消拜访等］向你致以诚挚歉意',
          notes: '致谢带 {k:to you for}；致歉用复数 {k:apologies for}，{k:for} 后接名词或动名词（如 {k:having to cancel}）。'
        }
      ]
    },
    p3: {
      intro: '速通版只需背熟第 1 行即可用于各类日常与校园书信；进阶版根据全信语气从下方对应行中选择。',
      examples: {
        fast: {
          label: '速通版拼接示例',
          text: '{k:I hope }{b:these suggestions / these details about the event / my recommendation / my reply / my explanation / this information }{k:will be helpful. Please feel free to contact me if you need anything else.}',
          cn: '我希望这些建议／关于活动的这些细节／我的推荐／我的回复／我的解释／这些信息能有所帮助。如还需其他信息，请随时联系我。'
        },
        advanced: {
          label: '进阶版拼接示例（以第2类盼参与／反馈为例）',
          text: '{k:Your }{b:participation / kind assistance / valuable feedback / kind reply / consideration }{k:will be greatly appreciated. I look forward to hearing from you.}',
          cn: '非常感谢你的参与／热情协助／宝贵反馈／惠予回复／周全考虑。期待你的回复。'
        }
      },
      rows: [
        {
          scene: '第1类 · 给建议／推荐／介绍／答复',
          sceneSub: '（向对方提供主意、推荐或信息）',
          fast: '{k:I hope }{b:these suggestions / these details about the event / my recommendation / my reply / my explanation / this information }{k:will be helpful. Please feel free to contact me if you need anything else.}',
          fastCn: '我希望这些建议／关于活动的这些细节／我的推荐／我的回复／我的解释／这些信息能有所帮助。如还需其他信息，请随时联系我。',
          advanced: '{k:I hope }{b:these suggestions / my recommendation / my reply / this information }{k:will be helpful to you. Please feel free to contact me if you need anything else.}',
          advancedCn: '我希望这些建议／我的推荐／我的回复／这些信息能对你有所帮助。如还需其他信息，请随时联系我。',
          notes: '蓝色斜杠中按信件内容选 1 项填写；{k:information} 为不可数名词，前面搭配单数 {k:this}。'
        },
        {
          scene: '第2类 · 邀请／分工／交方案／追问收尾',
          sceneSub: '（盼望对方参加、协助、反馈或回复）',
          fast: '（同第 1 类）',
          fastCn: '我希望这些建议／细节／回复／信息能有所帮助。如还需其他信息，请随时联系我。',
          isFastSame: true,
          advanced: '{k:Your }{b:participation / kind assistance / valuable feedback / kind reply / consideration }{k:will be greatly appreciated. I look forward to hearing from you.}',
          advancedCn: '非常感谢你的参与／热情协助／宝贵反馈／惠予回复／周全考虑。期待你的回复。',
          notes: '斜杠中按语境选 1 项：邀请参加选 {k:participation}，请对方协助或请教生活选 {k:kind assistance}，征求方案意见选 {k:valuable feedback}，追问旅途细节选 {k:kind reply}，向学校建言选 {k:consideration}。注意 {k:look forward to hearing} 用动名词 {k:-ing}。'
        },
        {
          scene: '第3类 · 感谢／致歉／祝贺收尾',
          sceneSub: '（用于感谢信、道歉信、祝贺信）',
          fast: '（同第 1 类；纯感谢或祝贺末句可换用 {k:Best wishes to you.}）',
          fastCn: '同第 1 类；「Best wishes to you.」意为「向你致以最美好的祝愿。」',
          isFastSame: true,
          advanced: '{k:Once again, I would like to express my }{b:heartfelt thanks / sincere apologies / heartfelt congratulations }{k:to you. }{b:Best wishes to you. / I look forward to hearing from you.}',
          advancedCn: '再次向你致以最衷心的感谢／最诚挚的歉意／最热烈的祝贺。向你致以最美好的祝愿。／期待你的回复。',
          notes: '{k:thanks / apologies / congratulations} 均用复数；感谢与祝贺末句选 {k:Best wishes to you.}，致歉改期选 {k:I look forward to hearing from you.}。'
        },
        {
          scene: '第4类 · 事务公函／补充请求收尾',
          sceneSub: '（用于投诉、申请、辞职信）',
          fast: '{k:I hope }{b:you can look into this matter / consider my application / approve my request}{k:. I look forward to hearing from you.}',
          fastCn: '希望你能调查此事／考虑我的申请／批准我的请求。期待你的回复。',
          advanced: '{k:I would appreciate it if you could }{b:grant me an interview / resolve this issue / approve my request / share your views on }{r:[事项]}{b: at your earliest convenience}{k:. I look forward to hearing from you.}',
          advancedCn: '如果你能在方便时尽早为我安排一次面试／解决这一问题／批准我的请求／就［事项］分享你的看法，我将不胜感激。期待你的回复。',
          notes: '投诉选 {k:look into / resolve}，申请选 {k:consider / grant}，辞职选 {k:approve}（第二段末尾未用问句时，也可用于日常信件提出请求）。注意 {k:appreciate it if} 中保留 {k:it}。'
        }
      ]
    }
  };

  // Shared 4 routine builders for Body (Paragraph 2) so 2.2.1 (英一) and 2.2.2 (英二) stay DRY while preserving exact ordering and wording
  function routinePlanActivity(rankTitle, branchOrder) {
    const branches = {
      invite: {
        seq: '分支 · 邀请指导／参加',
        seqSub: '（邀请指导／参加）',
        fast: '',
        advanced: '{b:With your enthusiasm/expertise, you are warmly welcome to }{r:[通用参与动作] }{b:and share your insights.}',
        advancedCn: '凭借你的热情／专业专长，我们热烈欢迎你［参与动作］并分享你的独到见解。',
        notes: '写给同学或朋友选 {k:enthusiasm}，写给教授或评委选 {k:expertise}；{k:welcome to} 后接动词原形。'
      },
      prep: {
        seq: '分支 · 安排前期筹备分工',
        seqSub: '（安排前期筹备分工）',
        fast: '',
        advanced: '{b:To ensure everything goes smoothly, could you lend us a hand in }{r:[通用筹备工作(-ing形式)] }{b:beforehand?}',
        advancedCn: '为确保一切顺利进行，你能否提前协助我们［筹备工作］？',
        notes: '介词 {k:in} 后接动名词 {k:-ing}（填语料表中的 {k:preparing ... and checking ...}）；第三段搭配进阶版第 2 类（{k:kind assistance}）。'
      },
      materials: {
        seq: '分支 · 告知提前寄发资料',
        seqSub: '（告知提前寄发资料）',
        fast: '',
        advanced: '{b:Considering practical needs, we/I will send in advance all the materials and relevant details needed.}',
        advancedCn: '考虑到实际需求，我们／我将提前发送所需的全部资料与相关细节。',
        notes: '代表团队选 {k:we}，个人做展示选 {k:I}；用于支教、线上会议或文化讲座答复。'
      }
    };
    const orderedBranches = branchOrder.map((key, idx) => {
      const b = branches[key];
      return {
        seq: `第3句 · 分支${idx + 1}`,
        seqSub: b.seqSub,
        fast: b.fast,
        advanced: b.advanced,
        advancedCn: b.advancedCn,
        notes: b.notes
      };
    });
    const firstBranchExample = orderedBranches[0].advanced;
    const firstBranchExampleCn = orderedBranches[0].advancedCn;
    return {
      id: 'plan',
      title: rankTitle,
      examples: {
        fast: {
          label: '速通版拼接示例',
          text: '{k:The }{r:[活动或项目] }{k:will take place at }{r:[通用时间] }{b:in }{r:[通用地点]}{b: / online}, {k:aiming to }{r:[通用好处]}. {k:In particular, }{b:we / invited guests / volunteers / I }{k:plan to }{r:[通用动作1] }{b:and / and we hope you can }{r:[通用动作2]}. {b:With careful preparation, it will surely offer everyone a meaningful and rewarding experience.}',
          cn: '该［活动或项目］将于［通用时间］在［通用地点］／线上举行，旨在［通用好处］。具体而言，我们／受邀嘉宾／志愿者／我计划［通用动作1］，并且（我们希望你能）［通用动作2］。经过精心筹备，它必将为大家带来一段有意义且收获满满的体验。'
        },
        advanced: {
          label: '进阶版拼接示例（第3句以分支1为例）',
          text: `{k:Scheduled for }{r:[通用时间] }{b:at }{r:[通用地点]}{b: / online}, {k:this }{r:[活动或项目] }{k:aims to }{r:[通用好处]}. {k:In order to fulfill this aim, }{b:we / invited guests / volunteers / participants / I }{k:will }{r:[通用动作1] }{k:and }{r:[通用动作2]}. ${firstBranchExample}`,
          cn: `定于［通用时间］在［通用地点］／线上举行，本次［活动或项目］旨在［通用好处］。为实现这一目标，我们／受邀嘉宾／志愿者／参与者／我将［通用动作1］并［通用动作2］。${firstBranchExampleCn}`
        }
      },
      rows: [
        {
          seq: '第1句 · 必写',
          fast: '{k:The }{r:[活动或项目] }{k:will take place at }{r:[通用时间] }{b:in }{r:[通用地点]}{b: / online}, {k:aiming to }{r:[通用好处]}.',
          fastCn: '该［活动或项目］将于［通用时间］在［通用地点］／线上举行，旨在［通用好处］。',
          advanced: '{k:Scheduled for }{r:[通用时间] }{b:at }{r:[通用地点]}{b: / online}, {k:this }{r:[活动或项目] }{k:aims to }{r:[通用好处]}.',
          advancedCn: '定于［通用时间］在［通用地点］／线上举行，本次［活动或项目］旨在［通用好处］。',
          notes: '写具体地点保留 {k:in / at}；线上活动选 {k:online} 并去掉前面的 {k:in / at}；{k:aiming to / aims to} 后接动词原形。'
        },
        {
          seq: '第2句 · 必写',
          fast: '{k:In particular, }{b:we / invited guests / volunteers / I }{k:plan to }{r:[通用动作1] }{b:and / and we hope you can }{r:[通用动作2]}.',
          fastCn: '具体而言，我们／受邀嘉宾／志愿者／我计划［通用动作1］，并且（我们希望你能）［通用动作2］。',
          advanced: '{k:In order to fulfill this aim, }{b:we / invited guests / volunteers / participants / I }{k:will }{r:[通用动作1] }{k:and }{r:[通用动作2]}.',
          advancedCn: '为实现这一目标，我们／受邀嘉宾／志愿者／参与者／我将［通用动作1］并［通用动作2］。',
          notes: '按实际执行人选 1 个主语；{k:plan to / can / will} 后均接动词原形（如 {k:prepare}）；速通版需对方协助筹备时，连词选 {k:and we hope you can}。'
        },
        {
          seq: '第3句 · 固定收尾',
          fast: '{b:With careful preparation, it will surely offer everyone a meaningful and rewarding experience.}',
          fastCn: '经过精心筹备，它必将为大家带来一段有意义且收获满满的体验。',
          advanced: '',
          notes: '速通版直接默写整句；进阶版不写此句，按题干要求从下方三个分支中选 1 句。'
        },
        ...orderedBranches
      ]
    };
  }

  function routineSuggestions(rankTitle, branchOrder) {
    const branches = {
      personal: {
        seqSub: '（帮亲友个人出主意）',
        advanced: '{b:If needed, I would be delighted to offer further guidance and lend you a hand in }{r:[协助事项(-ing形式)]}.',
        advancedCn: '如有需要，我很乐意提供进一步指导，并在［协助事项］上助你一臂之力。',
        notes: '介词 {k:in} 后接动名词 {k:-ing}（如 {k:checking your slides / polishing your resume / making your study plan}）。'
      },
      school: {
        seqSub: '（向学校／群体提建议）',
        advanced: '{b:These feasible measures will be conducive to achieving the goal smoothly without bringing much burden.}',
        advancedCn: '这些可行举措将有助于顺利实现目标，且不会带来太大负担。',
        notes: '直接默写整句（固定搭配 {k:be conducive to achieving} 中用动名词 {k:achieving}）。'
      },
      collab: {
        seqSub: '（合作计划／征求意见）',
        advanced: '{b:Could you please tell me exactly what you think of this proposal, or suggest any adjustments you prefer?}',
        advancedCn: '你能否具体告诉我你对这份方案的看法，或提出你更偏好的调整建议？',
        notes: '用于合作调研或提交方案征求意见；第三段搭配进阶版第 2 类（{k:valuable feedback}）。'
      }
    };
    const orderedBranches = branchOrder.map((key, idx) => {
      const b = branches[key];
      return { seq: `第3句 · 分支${idx + 1}`, seqSub: b.seqSub, fast: '', advanced: b.advanced, advancedCn: b.advancedCn, notes: b.notes };
    });
    return {
      id: 'suggestions',
      title: rankTitle,
      examples: {
        fast: {
          label: '速通版拼接示例',
          text: '{k:First of all, it would be a good idea for }{b:you / us / our university }{k:to }{r:[通用动作1]}, {k:as this can }{r:[通用好处]}. {k:In addition, another practical step is to }{r:[通用动作2]}. {b:With these practical steps, the goal will surely be achieved, and I welcome any thoughts you may have.}',
          cn: '首先，对你／我们／我校而言，［通用动作1］是个好主意，因为这能［通用好处］。此外，另一项切实可行的举措是［通用动作2］。采取这些实用步骤，目标定能实现，欢迎你提出任何想法。'
        },
        advanced: {
          label: '进阶版拼接示例（第3句以分支1为例）',
          text: `{k:To start with, it is a viable option for }{b:you / us / the university }{k:to }{r:[通用动作1]}, {k:as it could }{r:[通用好处]}. {k:Moreover, it is highly recommended that }{b:you / we / the university }{k:should }{r:[通用动作2]}. ${orderedBranches[0].advanced}`,
          cn: `首先，对你／我们／学校来说，［通用动作1］是一个切实可行的选择，因为它能够［通用好处］。此外，强烈建议你／我们／学校［通用动作2］。${orderedBranches[0].advancedCn}`
        }
      },
      rows: [
        {
          seq: '第1句 · 必写',
          fast: '{k:First of all, it would be a good idea for }{b:you / us / our university }{k:to }{r:[通用动作1]}, {k:as this can }{r:[通用好处]}.',
          fastCn: '首先，对你／我们／我校而言，［通用动作1］是个好主意，因为这能［通用好处］。',
          advanced: '{k:To start with, it is a viable option for }{b:you / us / the university }{k:to }{r:[通用动作1]}, {k:as it could }{r:[通用好处]}.',
          advancedCn: '首先，对你／我们／学校来说，［通用动作1］是一个切实可行的选择，因为它能够［通用好处］。',
          notes: '给个人提建议选 {k:you}，两人合作选宾格 {k:us}，给学校提建议选 {k:our / the university}（接日常作息语料时前面加上 {k:encourage students to}）；{k:to / can / could} 后接动词原形。'
        },
        {
          seq: '第2句 · 必写',
          fast: '{k:In addition, another practical step is to }{r:[通用动作2]}.',
          fastCn: '此外，另一项切实可行的举措是［通用动作2］。',
          advanced: '{k:Moreover, it is highly recommended that }{b:you / we / the university }{k:should }{r:[通用动作2]}.',
          advancedCn: '此外，强烈建议你／我们／学校［通用动作2］。',
          notes: '进阶版 {k:that} 从句中两人合作选主格 {k:we}；{k:is to / should} 后均接动词原形。'
        },
        {
          seq: '第3句 · 固定收尾',
          fast: '{b:With these practical steps, the goal will surely be achieved, and I welcome any thoughts you may have.}',
          fastCn: '采取这些实用步骤，目标定能实现，欢迎你提出任何想法。',
          advanced: '',
          notes: '速通版直接默写整句，同时涵盖总结成效与征求对方看法。'
        },
        ...orderedBranches
      ]
    };
  }

  function routineIntroduce(rankTitle) {
    return {
      id: 'introduce',
      title: rankTitle,
      examples: {
        fast: {
          label: '速通版拼接示例',
          text: '{k:First of all, }{r:[对象名称] }{b:stands/stand out for / is adapted from }{r:[核心特色或原著名称]}, {k:which can }{r:[通用好处]}. {k:Moreover, you may take this chance to }{r:[通用体验或参与动作]}. {b:I believe this experience will leave a deep impression on you and prove well worth your time.}',
          cn: '首先，［对象名称］以［核心特色］而脱颖而出／改编自［原著名称］，这能［通用好处］。此外，你可以借此机会［通用体验或参与动作］。我相信这段经历会给你留下深刻印象，也会十分值得你的时间。'
        },
        advanced: {
          label: '进阶版拼接示例（第3句以分支1为例）',
          text: '{k:To begin with, }{r:[对象名称] }{b:is/are renowned for / full of / adapted from }{r:[核心特色或原著名称]}, {k:which gives }{b:it/them }{k:special appeal.} {k:In addition, what claims attention is }{r:[具体亮点或细节]}, {k:as it could }{r:[通用好处]}. {b:If time permits, you could / are warmly welcome to }{r:[通用体验或参与动作] }{b:to enjoy its/their charm firsthand.}',
          cn: '首先，［对象名称］以［核心特色］闻名／充满［特色］／改编自［原著名称］，这赋予了它／它们独特的魅力。此外，值得关注的是［具体亮点或细节］，因为这能够［通用好处］。如果时间允许，你可以／热烈欢迎你［通用体验或参与动作］，亲身感受它／它们的魅力。'
        }
      },
      rows: [
        {
          seq: '第1句 · 必写',
          fast: '{k:First of all, }{r:[对象名称] }{b:stands/stand out for / is adapted from }{r:[核心特色或原著名称]}, {k:which can }{r:[通用好处]}.',
          fastCn: '首先，［对象名称］以［核心特色］而脱颖而出／改编自［原著名称］，这能［通用好处］。',
          advanced: '{k:To begin with, }{r:[对象名称] }{b:is/are renowned for / full of / adapted from }{r:[核心特色或原著名称]}, {k:which gives }{b:it/them }{k:special appeal.}',
          advancedCn: '首先，［对象名称］以［核心特色］闻名／充满［特色］／改编自［原著名称］，这赋予了它／它们独特的魅力。',
          notes: '注意单复数一致：单数对象（一本书、一部短剧、一个展览）选 {k:stands / is ... gives it}（若介绍单个人物用 {k:gives him/her}）；复数对象（如 {k:letters / sites}）选 {k:stand / are ... gives them}；改编作品选 {k:is adapted from} 接原著名称。'
        },
        {
          seq: '第2句 · 必写',
          fast: '{k:Moreover, you may take this chance to }{r:[通用体验或参与动作]}.',
          fastCn: '此外，你可以借此机会［通用体验或参与动作］。',
          advanced: '{k:In addition, what claims attention is }{r:[具体亮点或细节]}, {k:as it could }{r:[通用好处]}.',
          advancedCn: '此外，值得关注的是［具体亮点或细节］，因为这能够［通用好处］。',
          notes: '速通版 {k:to} 后接动词原形（回答“目前是否在展”时，填入语料表中的 {k:visit them on public display at the City Museum now}）；进阶版 {k:is} 后接名词或动名词短语。'
        },
        {
          seq: '第3句 · 固定收尾',
          fast: '{b:I believe this experience will leave a deep impression on you and prove well worth your time.}',
          fastCn: '我相信这段经历会给你留下深刻印象，也会十分值得你的时间。',
          advanced: '',
          notes: '速通版直接默写整句；进阶版按题干要求从下方三个分支中选 1 句。'
        },
        {
          seq: '第3句 · 分支1',
          seqSub: '（建议体验／邀请参演）',
          fast: '',
          advanced: '{b:If time permits, you could / are warmly welcome to }{r:[通用体验或参与动作] }{b:to enjoy its/their charm firsthand.}',
          advancedCn: '如果时间允许，你可以／热烈欢迎你［通用体验或参与动作］，亲身感受它／它们的魅力。',
          notes: '纯推荐选 {k:you could}，邀请共同参与选 {k:you are warmly welcome to}，后接动词原形；单数对象选 {k:its}，复数对象选 {k:their}。'
        },
        {
          seq: '第3句 · 分支2',
          seqSub: '（说明目前能否观看）',
          fast: '',
          advanced: '{b:Currently, it is / they are open and accessible at }{r:[通用地点]}{b: / not publicly available yet, so I can share digital copies first.}',
          advancedCn: '目前，它／它们正在［通用地点］公开展出供参观／暂未向公众开放，所以我可以先分享电子版给你。',
          notes: '单数选 {k:it is}，复数（如 {k:letters}）选 {k:they are}；可按需选“正在公开展出”或“暂未公开、先发电子版”。'
        },
        {
          seq: '第3句 · 分支3',
          seqSub: '（看完分享继续追问）',
          fast: '',
          advanced: '{b:Meanwhile, could you please tell me more about }{r:[通用追问方向]}?',
          advancedCn: '同时，你能向我多介绍一些关于［通用追问方向］的情况吗？',
          notes: '{k:about} 后接名词短语；第三段搭配进阶版第 2 类（{k:kind reply}）。'
        }
      ]
    };
  }

  function routineEmotion(rankTitle, frontOrder, branchOrder) {
    const fronts = {
      apology: {
        seqSub: '（爽约改期／忘还物品致歉）',
        fast: '{b:I am sorry that I am unable to }{r:[原定动作(原形)] }{b:due to an unexpected exam. }{k:If convenient, I hope }{b:I/we/you can }{r:[下一步动作]}.',
        fastCn: '很抱歉，由于一场突发考试，我无法［原定动作］。如果方便的话，希望我／我们／你能［下一步动作］。',
        advanced: '{k:I value }{r:[约定或物品] }{k:greatly, but owing to }{r:[突发原因, 如 an unexpected exam]}, {k:I }{b:am / was }{k:unable to }{r:[原定动作(原形)] }{k:as planned.}',
        advancedCn: '我非常珍视［约定或物品］，但由于［突发原因，如一场突发考试］，我未能按原计划［原定动作］。',
        notes: '{k:unable to} 后接动词原形；速通版第 2 句按补救人选主语：自己寄回物品选 {k:I can}，双方改期见面选 {k:we can}。'
      },
      gratitude: {
        seqSub: '（感谢热情招待／具体帮助）',
        fast: '{k:I am truly grateful for }{r:[通用帮助内容(名词)]}, {k:which helped me a lot. If convenient, I hope }{b:I/we/you can }{r:[下一步动作]}.',
        fastCn: '我由衷感谢你提供的［通用帮助内容］，这对我帮助很大。如果方便的话，希望我／我们／你能［下一步动作］。',
        advanced: '{k:It was very thoughtful of you to offer }{r:[通用帮助内容(名词)]}. {k:If it had not been for your timely support, things would not have gone so smoothly.}',
        advancedCn: '你如此周到地提供［通用帮助内容］，真是太贴心了。若非你的及时支持，事情不会进展得如此顺利。',
        notes: '{k:grateful for / offer} 后接名词短语（如 {k:your warm reception / generous hospitality}）。'
      },
      habit: {
        seqSub: '（介绍习惯／谈观看感受）',
        fast: '{b:In daily life, I usually }{r:[日常动作(原形)]}{b: / I was deeply impressed by }{r:[具体画面]}, {k:which can }{r:[通用好处]}. {k:If convenient, I hope }{b:you/we/I can }{r:[下一步动作]}.',
        fastCn: '日常生活中，我通常会［日常动作］／你分享的［具体画面］令我印象深刻，这能够［通用好处］。如果方便的话，希望你／我们／我能［下一步动作］。',
        advanced: '{b:In daily life, I am accustomed to }{r:[日常习惯(-ing形式)]}{b: / I was deeply touched by }{r:[具体画面]}{b: in what you shared}. {b:Such regular habits / lively moments }{k:could }{r:[通用好处]}.',
        advancedCn: '日常生活中，我习惯于［日常习惯］／你分享中出现的［具体画面］深深打动了我。这样规律的习惯／生动的瞬间能够［通用好处］。',
        notes: '速通版 {k:usually} 后接动词原形（{k:keep ... and exercise ...}）；进阶版介词 {k:accustomed to / touched by} 后接动名词 {k:-ing}（如 {k:keeping ... and exercising ... / seeing ...}）。谈习惯选 {k:Such regular habits}，谈视频感受选 {k:Such lively moments}。'
      }
    };
    const branches = {
      remedy: {
        seqSub: '（提议改期补救／回请做客）',
        advanced: '{b:To make up for it / In return, I hope to }{r:[补救或回请动作]}, {b:or please suggest any arrangement you prefer.}',
        advancedCn: '为了弥补遗憾／作为回报，我希望能够［补救或回请动作］，或者也欢迎你提出更喜欢的安排。',
        notes: '致歉补救选 {k:To make up for it}，感谢回请选 {k:In return}；{k:hope to} 后接动词原形。'
      },
      followup: {
        seqSub: '（顺带请教建议／追问细节）',
        advanced: '{b:Meanwhile, could you please share more details / practical tips regarding }{r:[通用追问或咨询事项]}?',
        advancedCn: '同时，能否请你分享更多关于［追问或咨询事项］的细节／实用建议？',
        notes: '追问旅程细节选 {k:more details}，请教当地生活选 {k:practical tips}，{k:regarding} 后接名词短语；第三段搭配进阶版第 2 类（{k:kind reply / kind assistance}）。'
      }
    };
    const orderedFronts = frontOrder.map((key, idx) => {
      const f = fronts[key];
      const letter = ['A', 'B', 'C'][idx];
      return { seq: `前段 · 模式${letter}`, seqSub: f.seqSub, fast: f.fast, fastCn: f.fastCn, advanced: f.advanced, advancedCn: f.advancedCn, notes: f.notes };
    });
    const orderedBranches = branchOrder.map((key, idx) => {
      const b = branches[key];
      return { seq: `第3句 · 分支${idx + 1}`, seqSub: b.seqSub, fast: '', advanced: b.advanced, advancedCn: b.advancedCn, notes: b.notes };
    });
    return {
      id: 'emotion',
      title: rankTitle,
      examples: {
        fast: {
          label: '速通版拼接示例（前段以模式A为例）',
          text: `${orderedFronts[0].fast} {b:Your kindness means a great deal to me, and it is a pleasure staying in touch with you.}`,
          cn: `${orderedFronts[0].fastCn} 你的善意对我意义重大，能一直与你保持联系令我感到十分愉快。`
        },
        advanced: {
          label: '进阶版拼接示例（以模式A＋分支1为例）',
          text: `${orderedFronts[0].advanced} ${orderedBranches[0].advanced}`,
          cn: `${orderedFronts[0].advancedCn} ${orderedBranches[0].advancedCn}`
        }
      },
      rows: [
        ...orderedFronts,
        {
          seq: '第3句 · 固定收尾',
          fast: '{b:Your kindness means a great deal to me, and it is a pleasure staying in touch with you.}',
          fastCn: '你的善意对我意义重大，能一直与你保持联系令我感到十分愉快。',
          advanced: '',
          notes: '速通版直接默写整句；进阶版按题干要求从下方两个分支中选 1 句。'
        },
        ...orderedBranches
      ]
    };
  }

  const BODY_BY_EXAM = {
    en1: {
      title: '2.2.1 考研英语（一）给朋友写信 · 第二段',
      intro: '书信第二段固定写 3句话（约55—65词）。下表按英语（一）历年考频由高到低排列，提供速通版（用词平实，第 3 句固定免填）与进阶版（句式丰富，第 3 句按情境选分支）两套写法，每个套路表上方均附有整段拼接示例，备考时选定一套背熟即可。句中需要填充的具体内容统一取自「6 条故事线万能语料」（每行均配有同类替换表达供灵活选用）。',
      ranks: [
        { rank: '第 1 顺位', desc: '组织活动、邀请参与、安排筹备分工、说明项目流程', routine: '套路一：策划活动', note: '常考必背' },
        { rank: '第 2 顺位', desc: '提出建议、拟定计划方案、帮对方解决实际问题', routine: '套路二：给建议和方案', note: '常考必背' },
        { rank: '第 3 顺位', desc: '介绍事物或文化、推荐作品景点、说明馆藏或展出情况', routine: '套路三：介绍或推荐某个东西', note: '常考必背' },
        { rank: '第 4 顺位', desc: '表达感谢、致歉改期、分享个人日常习惯或观看感受', routine: '套路四：表心意与谈近况等情感类', note: '近十七年未考，留作备选' }
      ],
      routines: [
        routinePlanActivity('1. 套路一：策划活动', ['invite', 'prep', 'materials']),
        routineSuggestions('2. 套路二：给建议和方案', ['personal', 'school', 'collab']),
        routineIntroduce('3. 套路三：介绍或推荐某个东西'),
        routineEmotion('4. 套路四：表心意与谈近况等情感类（留作备选）', ['apology', 'gratitude', 'habit'], ['remedy', 'followup'])
      ]
    },
    en2: {
      title: '2.2.2 考研英语（二）给朋友写信 · 第二段',
      intro: '书信第二段固定写 3句话（约55—65词）。下表按英语（二）历年考频由高到低排列，提供速通版（用词平实，第 3 句固定免填）与进阶版（句式丰富，第 3 句按情境选分支）两套写法，每个套路表上方均附有整段拼接示例，备考时选定一套背熟即可。句中需要填充的具体内容统一取自「6 条故事线万能语料」（每行均配有同类替换表达供灵活选用）。',
      ranks: [
        { rank: '第 1 顺位', desc: '表达感谢、致歉改期、分享个人日常习惯或观看感受', routine: '套路一：表心意与谈近况等情感类', note: '常考必背' },
        { rank: '第 2 顺位', desc: '提出建议、拟定计划方案、帮对方解决实际问题', routine: '套路二：给建议和方案', note: '常考必背' },
        { rank: '第 3 顺位', desc: '组织活动、邀请参与、安排筹备分工、说明项目流程', routine: '套路三：策划活动', note: '常考必背' },
        { rank: '第 4 顺位', desc: '介绍事物或文化、推荐作品景点、方案二选一、说明现状', routine: '套路四：介绍或推荐某个东西', note: '常考必背' }
      ],
      routines: [
        routineEmotion('1. 套路一：表心意与谈近况等情感类', ['habit', 'apology', 'gratitude'], ['followup', 'remedy']),
        routineSuggestions('2. 套路二：给建议和方案', ['collab', 'personal', 'school']),
        routinePlanActivity('3. 套路三：策划活动', ['materials', 'invite', 'prep']),
        routineIntroduce('4. 套路四：介绍或推荐某个东西')
      ]
    }
  };

  // 6 universal storyline rows (same core storylines, sorted by考频 for en1 vs en2)
  const STORYLINES = {
    sages: {
      topicBase: '先贤汇报与日常备战',
      topicSub: '（汇报、求职、学习、竞赛、评委）',
      object: '{r:ancient scientist Zhang Heng}（张衡）\n／ {r:ancient mathematician Zu Chongzhi}（祖冲之）\n／ {r:ancient inventor Cai Lun}（蔡伦）\n／ {r:ancient astronomer Guo Shoujing}（郭守敬）\n（通用求职／学习题免填）',
      objectCn: '古代科学家张衡 ／ 古代数学家祖冲之 ／ 古代发明家蔡伦 ／ 古代天文学家郭守敬',
      highlight: '{r:creative ancient inventions}\n／ {r:remarkable breakthroughs in math and astronomy}\n／ {r:major innovations in papermaking}\n／ {r:accurate calendar reform and water projects}',
      highlightCn: '富有创造力的古代发明 ／ 数学与天文学上的卓越突破 ／ 造纸术领域的重大革新 ／ 精准的历法改革与水利工程',
      actions: '① {r:collect reliable materials online / work out a clear plan and schedule / consult reliable sources in the library}\n② {r:use clear pictures to explain key points / practice with partners for specific feedback / draft a clear outline in advance}\n（邀评委／嘉宾用：{r:serve as a judge and give comments / deliver a short speech and offer guidance}）',
      actionsCn: '① 在网上搜集可靠资料 ／ 制定清晰的计划与日程 ／ 在图书馆查阅可靠文献\n② 用清晰的图片讲解要点 ／ 与同伴练习并获取具体反馈 ／ 提前起草清晰的大纲\n（邀评委／嘉宾：担任评委并给予点评 ／ 发表简短演讲并提供指导）',
      benefit: '{r:improve practical skills and boost preparation efficiency}\n／ {r:build confidence and ensure a smooth performance}',
      benefitCn: '提升实用技能并提高准备效率 ／ 建立自信并确保表现顺利'
    },
    classics: {
      topicBase: '经典名著与文化展演',
      topicSub: '（短剧、荐书影、文化讲座、典礼）',
      object: '{r:Journey to the West}（《西游记》）\n／ {r:Romance of the Three Kingdoms}（《三国演义》）\n／ {r:Dream of the Red Chamber}（《红楼梦》）\n／ {r:Teahouse}（《茶馆》）',
      objectCn: '《西游记》 ／ 《三国演义》 ／ 《红楼梦》 ／ 《茶馆》',
      highlight: '{r:classic Chinese culture / vivid stories of teamwork and courage}\n／ {r:memorable characters and engaging plots}\n／ {r:profound wisdom and lasting artistic value}',
      highlightCn: '中国古典文化 ／ 充满团队协作与勇气的生动故事 ／ 令人难忘的人物与扣人心弦的情节 ／ 深邃的智慧与持久的艺术价值',
      actions: '① {r:read selected chapters or watch clips first / discuss classic plots and characters together}\n② {r:take a role in our short play / sharing session} ／ {r:exchange reading notes and personal reflections}',
      actionsCn: '① 先阅读精选章节或观看片段 ／ 一起探讨经典情节与人物\n② 在我们的短剧／分享会中扮演一个角色 ／ 交流读书笔记与个人感悟',
      benefit: '{r:broaden horizons and deepen cultural understanding}\n／ {r:appreciate the beauty of Chinese literature and art}',
      benefitCn: '拓宽视野并加深文化理解 ／ 领略中国文学与艺术之美'
    },
    crafts: {
      topicBase: '非遗剪纸与实用文创',
      topicSub: '（手作展示、筹备分工、展览、义卖、支教）',
      object: '{r:traditional Chinese crafts like paper-cutting}（剪纸）\n／ {r:Chinese knotting}（中国结） ／ {r:bamboo weaving}（竹编）\n／ {r:Chinese calligraphy}（中国书法）',
      objectCn: '剪纸等中国传统手工艺 ／ 中国结 ／ 竹编 ／ 中国书法',
      highlight: '{r:turning classic folk patterns into practical cloth bags}\n／ {r:making delicate bookmarks, fans, and keychains}\n／ {r:delicate handiwork with rich cultural meanings}',
      highlightCn: '将经典民间纹样融入实用帆布袋 ／ 制作精致的书签、折扇与钥匙扣 ／ 蕴含丰富文化寓意的精巧手工',
      actions: '① {r:hold/join hands-on workshops to try craft making / watch live demonstrations by young craftspeople}\n② {r:prepare/preparing bilingual guide cards and check/checking venue facilities / put/putting up posters and set/setting up display tables}',
      actionsCn: '① 举办／参加动手工坊体验手工制作 ／ 观看青年手艺人的现场演示\n② 准备双语导览卡并检查场馆设施 ／ 张贴海报并布置展台',
      benefit: '{r:combine traditional culture with modern everyday life}\n／ {r:spark greater interest in traditional Chinese arts}\n（义卖／支教用：{r:offer practical help to those in need / raise funds to buy books for rural children}）',
      benefitCn: '将传统文化与现代日常生活相结合 ／ 激发大家对中国传统艺术的更大兴趣\n（义卖／支教：为有需要的人提供切实帮助 ／ 筹集资金为乡村儿童购买书籍）'
    },
    foodLetters: {
      topicBase: '传统饮食与手写家书',
      topicSub: '（美食节、家书展、旅行视频、待客、迎新）',
      object: '{r:Chinese food traditions} ／ {r:traditional festival customs}（传统节俗）\n／ {r:handwritten family letters} ／ {r:old family photos}（家庭老照片）',
      objectCn: '中国饮食传统 ／ 传统节俗 ／ 手写家书 ／ 家庭老照片',
      highlight: '{r:warm family care, hospitality, and wisdom in daily life}\n／ {r:distinctive local flavors and festive atmosphere}\n／ {r:touching stories of ordinary Chinese families}',
      highlightCn: '日常生活中温暖的亲情关怀、待客之道与生活智慧 ／ 独具特色的地方风味与节日氛围 ／ 普通中国家庭的感人故事',
      actions: '① {r:make dumplings together and taste famous local dishes / try making zongzi and experience Chinese tea culture}\n② {r:visit them on public display at the City Museum now / view the free exhibition at our university library now}（看展填此项）',
      actionsCn: '① 一起包饺子并品尝知名地方美食 ／ 体验包粽子与中国茶文化\n② 目前可在市博物馆公开参观展出 ／ 目前可在我校图书馆免费观展（看展填此项）',
      benefit: '{r:foster warm bonds / make it easier to adjust to the new environment}\n／ {r:experience authentic everyday life in China}',
      benefitCn: '增进温暖情谊 ／ 帮助更快适应新环境 ／ 体验真实地道的中国日常生活'
    },
    heritage: {
      topicBase: '历史名迹与古镇建筑',
      topicSub: '（荐景点、游历史遗迹、古镇保护调研）',
      object: '{r:historical sites like Dujiangyan and ancient towns}（都江堰与古镇）\n／ {r:the Great Wall and the Forbidden City}（长城与故宫）\n／ {r:the Classical Gardens of Suzhou}（苏州古典园林）',
      objectCn: '都江堰与古镇等历史名迹 ／ 长城与故宫 ／ 苏州古典园林',
      highlight: '{r:classic traditional architecture and centuries-old local history}\n／ {r:remarkable ancient engineering and natural scenery}\n／ {r:peaceful courtyards and authentic local customs}',
      highlightCn: '典雅的传统建筑与百年地方历史 ／ 令人叹服的古代工程与自然风光 ／ 宁静幽雅的庭院与地道民俗',
      actions: '① {r:conduct field visits and interviews / book tickets early to avoid crowds / check opening hours and plan the route ahead}\n② {r:take a guided tour and compare old photos with the sites today / talk with local residents and record building conditions}',
      actionsCn: '① 开展实地走访与访谈 ／ 提前订票避开人流 ／ 查好开放时间并提前规划路线\n② 参加导览游并将老照片与现状对比 ／ 与当地居民交谈并记录建筑保存状况',
      benefit: '{r:broaden horizons and deepen cultural understanding}\n／ {r:raise awareness of cultural heritage protection}',
      benefitCn: '拓宽视野并加深文化理解 ／ 提高文化遗产保护意识'
    },
    routine: {
      topicBase: '规律作息与日常应急',
      topicSub: '（体育建议、室友习惯、爽约改期、寄还物品）',
      object: '无（直接用题干日常事项，如 {r:campus sports} ／ {r:my daily habits} ／ {r:our planned visit}）',
      objectCn: '如：校园体育活动 ／ 我的日常习惯 ／ 我们原定的拜访',
      highlight: '无',
      highlightCn: '',
      actions: '① {r:(encourage students to) keep/keeping regular hours and exercise/exercising daily / go/going jogging or play/playing badminton after class / keep/keeping shared spaces tidy and air/airing the room often}\n② {r:upgrade sports facilities and hold regular campus runs}（体育建议用） ／ {r:reschedule our visit for next month / mail it back via EMS / buy a new copy as a replacement}（致歉填此项）',
      actionsCn: '① （鼓励学生）保持规律作息并每日锻炼 ／ 课后去慢跑或打羽毛球 ／ 保持公共空间整洁并常通风换气\n② 升级体育设施并定期举办校园跑（体育建议用） ／ 将我们的拜访改期至下个月 ／ 通过 EMS 寄回 ／ 买一本新书作为赔偿（致歉填此项）',
      benefit: '{r:relieve daily stress and improve fitness}\n／ {r:stay energetic and boost study efficiency / create a comfortable and harmonious living environment}',
      benefitCn: '缓解日常压力并增强体质 ／ 保持精力充沛并提升学习效率 ／ 营造舒适和谐的生活环境'
    }
  };

  const CORPUS_BY_EXAM = {
    en1: {
      title: '万能语料 · 英语一（6 条故事线）',
      tip: '题干未指定具体时间与地点时，可填 {r:2 p.m. this Friday} 与 {r:the Student Center}（馆藏与展览填 {r:the City Museum} 或 {r:our university library}）。根据题目主题选定下方对应的一行，每格斜杠前后均为同类可替换表达，按题意挑最顺手的一项填入第二段句式即可。',
      order: ['sages', 'classics', 'crafts', 'foodLetters', 'heritage', 'routine']
    },
    en2: {
      title: '万能语料 · 英语二（6 条故事线）',
      tip: '题干未指定具体时间与地点时，可填 {r:2 p.m. this Friday} 与 {r:the Student Center}（馆藏与展览填 {r:the City Museum} 或 {r:our university library}）。根据题目主题选定下方对应的一行，每格斜杠前后均为同类可替换表达，按题意挑最顺手的一项填入第二段句式即可。',
      order: ['foodLetters', 'crafts', 'sages', 'classics', 'heritage', 'routine']
    }
  };

  const FORMAL_GENRES = {
    title: '学有余力选背：告示、公文三类信与会议纪要格式和套话',
    intro: '除日常与校园交流书信外，考纲应用文还包括公文三类信（投诉信、申请信、辞职信）、告示／通知（Notice）与会议纪要（Meeting Minutes）。其中，公文三类信与会议纪要在历年真题中几乎不考，因此学有余力的同学直接将成篇模板背熟即可；告示（Notice）英语一考频较高，且中间填充的红色语料与前面书信“策划活动类”等套路完全通用，搞定告示的格式问题即可通杀各类告示。优先级建议：英语一的同学学有余力一定背诵告示模版，英语二选背；如果还有余力，会议纪要 > 公文三类信。',
    notice: {
      title: '一、告示／通知（Notice）',
      note: '格式与通用说明：第一行正中写标题 {k:Notice}（不加标点），日期与文末发布单位在缩进式中靠右写、在齐头式中空一行靠左顶格写，正文不写称呼与敬辞。句中所有红色语料均与前面书信《第二段模板》中“策划活动类”等部分的 6 条主题故事线完全通用，直接套用已背熟的红字表达即可。',
      en: [
        '{k:Notice}',
        '{k:December 20th, 2026}',
        '{k:　　Hosted by }{r:[主办方, 如 the Students\' Union]}{k:, }{r:[活动或项目名称]}{k: will take place from 2:00 p.m. to 5:00 p.m. on December 25th at the Student Center, aiming to }{r:[通用好处]}{k:.}',
        '{k:　　Featuring a variety of informative and engaging activities, this }{b:event / program }{k:offers a great opportunity to }{r:[具体活动内容]}{k:. }{b:（纯活动通知接此句：）Moreover, Professor Smith will be invited to }{r:[嘉宾或互动环节]}{b:, and with thorough arrangements, it is bound to bring everyone a truly rewarding experience. （含招募人员接此句：）Meanwhile, volunteers / student assistants are needed to }{r:[筹备或协助职责]}{b:. Applicants are expected to be responsible, highly motivated, and good at communication, and relevant experience is preferred.}',
        '{k:　　Interested students may sign up by emailing 123@university.edu.cn before December 23rd. For further details, please feel free to contact us. We look forward to your }{b:active participation / application}{k:.}',
        '{k:The Students\' Union}'
      ],
      cn: [
        '通知',
        '2026年12月20日',
        '　　由［主办方，如学生会］主办的［活动或项目名称］将于12月25日下午2时至5时在学生活动中心举行（若题干指定了其他时间或地点则对应替换），旨在［通用好处］。',
        '　　本次活动／项目包含丰富充实且富有吸引力的环节，为大家提供了［具体活动内容］的好机会。（纯活动通知接：）此外，史密斯教授将受邀前来［嘉宾或互动环节］；经过周密筹备，本次活动定会为大家带来一段收获满满的体验。（含招募人员接：）同时，现需招募志愿者／学生助理协助［筹备或协助职责］。希望申请者认真负责、积极主动且善于沟通，有相关经验者优先。',
        '　　感兴趣的同学请于12月23日前发送邮件至 123@university.edu.cn 报名。如需了解更多详情，请随时联系我们。期待大家的积极参与／踊跃申请。',
        '学生会（或题干指定发布单位）'
      ],
      chunks: [
        {
          label: '［主办方］与［活动或项目名称］常用词（题干有则直接抄题干）',
          items: '{r:the Students\' Union / Postgraduates\' Association / our university} 学生会／研究生会／我校 ； {r:the Campus Singing / Speech Contest} 校园歌唱／演讲比赛 ； {r:the Chinese Culture Summer Camp / Festival} 中国文化夏令营／文化节 ； {r:an International Academic Conference} 国际学术会议 ； {r:a Campus Sports Research Project} 校园体育研究项目 ； {r:a Library Orientation Session} 图书馆迎新导览会'
        },
        {
          label: '［通用好处］（直接复用书信“策划活动类”等故事线红字，填动词原形短语）',
          items: '{r:broaden horizons and deepen cultural understanding} 拓宽视野并加深文化理解 ； {r:combine traditional culture with modern everyday life} 将传统文化融入现代日常生活 ； {r:spark greater interest in traditional Chinese arts} 激发对中国传统艺术的兴趣 ； {r:improve practical skills and boost preparation efficiency} 提升实践技能与准备效率 ； {r:foster warm bonds / make it easier to adjust to the new environment} 增进温暖情谊／帮助更快适应新环境 ； {r:relieve daily stress and improve fitness} 缓解日常压力并强健体魄 ； {r:offer practical help to those in need} 为有需要的人提供切实帮助'
        },
        {
          label: '［具体活动内容］（直接复用书信故事线红字，填动词原形短语）',
          items: '{r:join hands-on workshops to try craft making} 参加动手工坊体验手工制作 ； {r:watch live demonstrations by young craftspeople} 观看青年手艺人现场演示 ； {r:make dumplings together and taste famous local dishes} 一起包饺子并品尝知名地方美食 ； {r:try making zongzi and experience Chinese tea culture} 体验包粽子与中国茶文化 ； {r:discuss classic plots and characters together} 共同探讨经典情节与人物 ； {r:exchange reading notes and personal reflections} 交流读书笔记与个人感悟 ； {r:go jogging or play badminton after class} 课后慢跑或打羽毛球 ； {r:consult reliable sources in the library} 在图书馆查阅可靠资料'
        },
        {
          label: '［嘉宾或互动环节］（纯活动通知用，直接复用书信故事线红字）',
          items: '{r:serve as a judge and give comments} 担任评委并进行点评 ； {r:deliver a short speech and offer guidance} 发表简短致辞并给予指导'
        },
        {
          label: '［筹备或协助职责］（含招募人员用，直接复用书信“策划活动类”等故事线红字）',
          items: '{r:prepare bilingual guide cards and check venue facilities} 准备双语导览卡并检查场馆设施 ； {r:put up posters and set up display tables} 张贴海报并布置展台 ； {r:conduct field visits and interviews} 开展实地走访与访谈 ； {r:collect reliable materials online and work out a clear plan and schedule} 上网搜集可靠资料并制定清晰计划与日程'
        }
      ]
    },
    officialLetters: [
      {
        id: 'complaint',
        title: '1. 投诉信',
        en: [
          '{k:Dear Sir or Madam,}',
          '{k:　　I am writing to file a complaint regarding one of your products.}',
          '{k:　　I have long been a loyal customer of your brand, yet this shopping experience really let me down. Just days after my purchase, faults appeared one after another, ranging from }{r:[问题1]}{k: to }{r:[问题2]}{k:, causing considerable inconvenience in my daily life. According to your after-sales guarantee, I hope you can either send me a replacement or give me a full refund.}',
          '{k:　　Thank you for looking into this matter. I would appreciate it if my request could receive due attention, and I look forward to your prompt reply.}',
          '{k:Yours sincerely,}',
          '{k:Li Ming}'
        ],
        cn: [
          '亲爱的先生或女士：',
          '　　我写信是为了投诉贵方的一款产品。',
          '　　我一直是贵品牌的忠实顾客，但这次购物体验确实令我失望。购买仅几天后，故障便接连出现，从［问题1］到［问题2］，给我的日常生活造成了很大不便。根据贵方的售后保障承诺，我希望贵方能为我寄送一件替换品或予以全额退款。',
          '　　感谢您调查此事。如我的诉求能得到应有的重视，我将不胜感激，期待您的尽快回复。',
          '诚挚的，',
          '李明'
        ],
        chunks: [
          {
            label: '［问题1 ／ 问题2］常用词（名词短语）',
            items: '{r:frequent shutdowns} 频繁关机 ； {r:a short-lived battery} 电池不耐用 ； {r:an unstable system} 系统不稳定 ； {r:unqualified materials} 材质不合格 ； {r:missing pages and printing errors} 缺页与印刷错误'
          }
        ]
      },
      {
        id: 'application',
        title: '2. 申请信',
        en: [
          '{k:Dear Sir or Madam,}',
          '{k:　　Having learned from your notice that you are looking for }{r:[申请的职位或项目成员]}{k:, I am keen to }{b:apply for this position / join this program}{k:.}',
          '{k:　　As a senior student with a solid academic record, I believe I am well qualified for this }{b:role / program}{k:. For one thing, my academic training and practical experience in }{r:[相关领域]}{k: fit your requirements well, making me a strong candidate. For another, I am responsible, diligent, highly motivated, and good at communication. Once given the opportunity to join your team, I will spare no effort to perform all my duties well.}',
          '{k:　　Thank you for your time and kind consideration. I look forward to hearing from you.}',
          '{k:Yours sincerely,}',
          '{k:Li Ming}'
        ],
        cn: [
          '亲爱的先生或女士：',
          '　　从贵方通知中得知你们正在招募［申请的职位或项目成员］，我非常希望申请这一职位／参加这一项目。',
          '　　作为一名学业成绩扎实的大四学生，我相信自己完全具备该岗位／项目的资格。一方面，我在［相关领域］的专业训练与实践经验十分契合贵方要求，使我成为一名有竞争力的候选人；另一方面，我为人负责勤勉、积极主动，且善于沟通。若有幸加入贵团队，我定会不遗余力地履行好各项职责。',
          '　　感谢您抽出宝贵时间予以考虑。期待您的回复。',
          '诚挚的，',
          '李明'
        ],
        chunks: [
          {
            label: '［申请的职位或项目成员］常用词',
            items: '{r:community volunteers} 社区志愿者 ； {r:volunteers for the online teaching program} 线上支教项目志愿者 ； {r:participants for your academic summer camp} 学术夏令营成员 ； {r:a student assistant / club member / campus editor} 学生助理／社团成员／校刊编辑'
          },
          {
            label: '［相关领域］常用词',
            items: '{r:organizing campus activities} 组织校园活动 ； {r:cultural exchange} 文化交流 ； {r:volunteer service and teamwork} 志愿服务与团队协作'
          }
        ]
      },
      {
        id: 'resignation',
        title: '3. 辞职信',
        en: [
          '{k:Dear }{b:Mr. / Ms. }{r:[姓氏]}{b: / Sir or Madam}{k:,}',
          '{k:　　It is with deep regret that I am writing to formally resign from my post as }{r:[职位名称]}{k:.}',
          '{k:　　Throughout my time working here, I have greatly appreciated your generous support and got along very well with my colleagues. However, due to }{r:[辞职原因1]}{k: as well as }{r:[辞职原因2]}{k:, I find myself unable to devote enough time and energy to this role. Under the circumstances, I feel it is best to step down, and I will ensure a smooth handover before leaving.}',
          '{k:　　I sincerely apologize for any inconvenience my departure may cause, and I wish you and all my colleagues continued success.}',
          '{k:Yours sincerely,}',
          '{k:Li Ming}'
        ],
        cn: [
          '亲爱的［先生／女士］：',
          '　　我怀着深深的遗憾写信给您，正式辞去我担任的［职位名称］一职。',
          '　　在任职期间，我非常感激您在工作上给予的慷慨支持，也与各位同事相处得十分融洽。然而，由于［辞职原因1］以及［辞职原因2］，我已无法再为这一岗位投入足够的时间和精力。在此情况下，我认为辞去职务最为妥当，并会在离职前确保工作平稳交接。',
          '　　对于我的离职可能给您带来的不便，我深表歉意，并衷心祝愿您和全体同事未来一切顺利。',
          '诚挚的，',
          '李明'
        ],
        chunks: [
          {
            label: '［职位名称］常用词',
            items: '{r:an editor of the university magazine} 校刊编辑 ； {r:a teaching / research assistant} 助教／科研助理 ； {r:a part-time receptionist} 兼职接待员'
          },
          {
            label: '［辞职原因1 ／ 辞职原因2］常用词（名词短语）',
            items: '{r:heavy academic pressure} 繁重的学业压力 ； {r:my upcoming postgraduate entrance exam} 即将到来的研究生入学考试 ； {r:family relocation to another city} 随家人搬迁至外地 ； {r:a long daily commute} 日常通勤距离过远'
          }
        ]
      }
    ],
    minutes: {
      title: '三、会议纪要（Meeting Minutes）',
      note: '格式提醒：会议纪要固定采用{k:齐头式}，从标题、文头到正文和落款，每一行均靠左顶格书写。',
      en: [
        '{k:Minutes of the Meeting on }{r:[会议主题]}',
        '（此处空一行）',
        '{k:Time: From 2:00 p.m. to 4:00 p.m. on December 20th, 2026}',
        '{k:Place: Student Center}',
        '{k:Present: Faculty members and student representatives}',
        '{k:Presided by: Zhang Wei}',
        '（此处空一行）',
        '{k:Summary:}',
        '{k:The meeting focused on ways of }{r:[会议主题]}{k:. Following a thorough discussion, three feasible measures were put forward for adoption.}',
        '（此处空一行）',
        '{k:All attendees agreed that the top priority is to }{r:[举措1]}{k:. Moreover, it was considered necessary to }{r:[举措2]}{k:. In addition, joint efforts should be made to }{r:[举措3]}{k:.}',
        '（此处空一行）',
        '{k:Overall, the meeting offered a valuable opportunity for participants to share their ideas and experience on }{r:[会议主题]}{k:, and it also helped to }{r:[会议意义]}{k:.}',
        '（此处空一行）',
        '{k:Submitted by: Li Ming}',
        '{k:Date: December 21st, 2026}'
      ],
      cn: [
        '关于［会议主题］的会议纪要',
        '（此处空一行）',
        '时间：2026年12月20日下午2时至4时',
        '地点：学生活动中心',
        '出席人员：教职工与学生代表',
        '主持人：张伟',
        '（此处空一行）',
        '摘要：',
        '本次会议重点探讨了［会议主题］的方法。经过充分讨论，会上提出了三项可供采纳的可行举措。',
        '（此处空一行）',
        '全体与会人员一致认为，首要任务是［举措1］。此外，大家认为有必要［举措2］。同时，各方还应共同努力［举措3］。',
        '（此处空一行）',
        '总体而言，本次会议为与会人员交流关于［会议主题］的想法与经验提供了宝贵机会，也有助于［会议意义］。',
        '（此处空一行）',
        '提交人：李明',
        '日期：2026年12月21日'
      ],
      chunks: [
        {
          label: '［会议主题］常用词（填动名词 -ing 短语）',
          items: '{r:creating a better reading environment} 营造更好的阅读环境 ； {r:building a green and energy-saving campus} 建设绿色节能校园 ； {r:enriching campus cultural life} 丰富校园文化生活'
        },
        {
          label: '［举措1 ／ 举措2 ／ 举措3］常用词（均填动词原形短语）',
          items: '{r:post clear rules at the library entrance} 在图书馆入口张贴明确规定 ； {r:remind students not to bring smelly food inside} 提醒学生勿将气味较重的食物带入馆内 ； {r:recruit student volunteers for daily supervision} 招募学生志愿者开展日常监督 ； {r:reduce daily power waste and promote recycling} 减少日常电力浪费并推广循环利用'
        },
        {
          label: '［会议意义］常用词（填动词原形短语）',
          items: '{r:reduce unnecessary conflicts among students} 减少学生之间不必要的矛盾 ； {r:build a more harmonious and orderly campus} 建设更加和谐有序的校园 ； {r:raise public awareness of environmental protection} 提高公众环保意识'
        }
      ]
    }
  };

  const STORYLINE_PHRASE_CN = {
    // 1. sages
    'ancient scientist Zhang Heng': '古代科学家张衡',
    'ancient mathematician Zu Chongzhi': '古代数学家祖冲之',
    'ancient inventor Cai Lun': '古代发明家蔡伦',
    'ancient astronomer Guo Shoujing': '古代天文学家郭守敬',
    'creative ancient inventions': '富有创造力的古代发明',
    'remarkable breakthroughs in math and astronomy': '数学与天文学上的卓越突破',
    'major innovations in papermaking': '造纸术领域的重大革新',
    'accurate calendar reform and water projects': '精准的历法改革与水利工程',
    'collect reliable materials online': '在网上搜集可靠资料',
    'work out a clear plan and schedule': '制定清晰的计划与日程',
    'consult reliable sources in the library': '在图书馆查阅可靠文献',
    'use clear pictures to explain key points': '用清晰的图片讲解要点',
    'practice with partners for specific feedback': '与同伴练习并获取具体反馈',
    'draft a clear outline in advance': '提前起草清晰的大纲',
    'serve as a judge and give comments': '担任评委并给予点评',
    'deliver a short speech and offer guidance': '发表简短演讲并提供指导',
    'improve practical skills and boost preparation efficiency': '提升实用技能并提高准备效率',
    'build confidence and ensure a smooth performance': '建立自信并确保表现顺利',
    // 2. classics
    'Journey to the West': '《西游记》',
    'Romance of the Three Kingdoms': '《三国演义》',
    'Dream of the Red Chamber': '《红楼梦》',
    'Teahouse': '《茶馆》',
    'classic Chinese culture': '中国古典文化',
    'vivid stories of teamwork and courage': '充满团队协作与勇气的生动故事',
    'memorable characters and engaging plots': '令人难忘的人物与扣人心弦的情节',
    'profound wisdom and lasting artistic value': '深邃的智慧与持久的艺术价值',
    'read selected chapters or watch clips first': '先阅读精选章节或观看片段',
    'discuss classic plots and characters together': '一起探讨经典情节与人物',
    'take a role in our short play / sharing session': '在我们的短剧／分享会中扮演一个角色',
    'exchange reading notes and personal reflections': '交流读书笔记与个人感悟',
    'broaden horizons and deepen cultural understanding': '拓宽视野并加深文化理解',
    'appreciate the beauty of Chinese literature and art': '领略中国文学与艺术之美',
    // 3. crafts
    'traditional Chinese crafts like paper-cutting': '剪纸等中国传统手工艺',
    'Chinese knotting': '中国结',
    'bamboo weaving': '竹编',
    'Chinese calligraphy': '中国书法',
    'turning classic folk patterns into practical cloth bags': '将经典民间纹样融入实用帆布袋',
    'making delicate bookmarks, fans, and keychains': '制作精致的书签、折扇与钥匙扣',
    'delicate handiwork with rich cultural meanings': '蕴含丰富文化寓意的精巧手工',
    'hold/join hands-on workshops to try craft making': '举办／参加动手工坊体验手工制作',
    'watch live demonstrations by young craftspeople': '观看青年手艺人的现场演示',
    'prepare/preparing bilingual guide cards and check/checking venue facilities': '准备双语导览卡并检查场馆设施',
    'put/putting up posters and set/setting up display tables': '张贴海报并布置展台',
    'combine traditional culture with modern everyday life': '将传统文化与现代日常生活相结合',
    'spark greater interest in traditional Chinese arts': '激发大家对中国传统艺术的更大兴趣',
    'offer practical help to those in need': '为有需要的人提供切实帮助',
    'raise funds to buy books for rural children': '筹集资金为乡村儿童购买书籍',
    // 4. foodLetters
    'Chinese food traditions': '中国饮食传统',
    'traditional festival customs': '传统节俗',
    'handwritten family letters': '手写家书',
    'old family photos': '家庭老照片',
    'warm family care, hospitality, and wisdom in daily life': '日常生活中温暖的亲情关怀、待客之道与生活智慧',
    'distinctive local flavors and festive atmosphere': '独具特色的地方风味与节日氛围',
    'touching stories of ordinary Chinese families': '普通中国家庭的感人故事',
    'make dumplings together and taste famous local dishes': '一起包饺子并品尝知名地方美食',
    'try making zongzi and experience Chinese tea culture': '体验包粽子与中国茶文化',
    'visit them on public display at the City Museum now': '目前可在市博物馆公开参观展出',
    'view the free exhibition at our university library now': '目前可在我校图书馆免费观展',
    'foster warm bonds': '增进温暖情谊',
    'make it easier to adjust to the new environment': '帮助更快适应新环境',
    'experience authentic everyday life in China': '体验真实地道的中国日常生活',
    // 5. heritage
    'historical sites like Dujiangyan and ancient towns': '都江堰与古镇等历史名迹',
    'the Great Wall and the Forbidden City': '长城与故宫',
    'the Classical Gardens of Suzhou': '苏州古典园林',
    'classic traditional architecture and centuries-old local history': '典雅的传统建筑与百年地方历史',
    'remarkable ancient engineering and natural scenery': '令人叹服的古代工程与自然风光',
    'peaceful courtyards and authentic local customs': '宁静幽雅的庭院与地道民俗',
    'conduct field visits and interviews': '开展实地走访与访谈',
    'book tickets early to avoid crowds': '提前订票避开人流',
    'check opening hours and plan the route ahead': '查好开放时间并提前规划路线',
    'take a guided tour and compare old photos with the sites today': '参加导览游并将老照片与现状对比',
    'talk with local residents and record building conditions': '与当地居民交谈并记录建筑保存状况',
    'raise awareness of cultural heritage protection': '提高文化遗产保护意识',
    // 6. routine
    'campus sports': '校园体育活动',
    'my daily habits': '我的日常习惯',
    'our planned visit': '我们原定的拜访',
    '(encourage students to) keep/keeping regular hours and exercise/exercising daily': '（鼓励学生）保持规律作息并每日锻炼',
    'go/going jogging or play/playing badminton after class': '课后去慢跑或打羽毛球',
    'keep/keeping shared spaces tidy and air/airing the room often': '保持公共空间整洁并常通风换气',
    'upgrade sports facilities and hold regular campus runs': '升级体育设施并定期举办校园跑',
    'reschedule our visit for next month': '将我们的拜访改期至下个月',
    'mail it back via EMS': '通过 EMS 寄回',
    'buy a new copy as a replacement': '买一本新书作为赔偿',
    'relieve daily stress and improve fitness': '缓解日常压力并增强体质',
    'stay energetic and boost study efficiency': '保持精力充沛并提升学习效率',
    'create a comfortable and harmonious living environment': '营造舒适和谐的生活环境'
  };

  const CORPUS_PRESETS = [
    {
      id: 'core_compact',
      label: '精选精简模板',
      desc: '6 条故事线常用核心搭配（每格精选 1–2 项）',
      picks: {
        'foodLetters:object': ['Chinese food traditions'],
        'foodLetters:highlight': ['warm family care, hospitality, and wisdom in daily life'],
        'foodLetters:actions': [
          'make dumplings together and taste famous local dishes',
          'view the free exhibition at our university library now'
        ],
        'foodLetters:benefit': ['experience authentic everyday life in China'],

        'crafts:object': ['traditional Chinese crafts like paper-cutting'],
        'crafts:highlight': ['delicate handiwork with rich cultural meanings'],
        'crafts:actions': [
          'hold/join hands-on workshops to try craft making',
          'put/putting up posters and set/setting up display tables'
        ],
        'crafts:benefit': ['spark greater interest in traditional Chinese arts'],

        'sages:object': ['ancient scientist Zhang Heng'],
        'sages:highlight': ['creative ancient inventions'],
        'sages:actions': [
          'collect reliable materials online',
          'practice with partners for specific feedback',
          'serve as a judge and give comments'
        ],
        'sages:benefit': ['improve practical skills and boost preparation efficiency'],

        'classics:object': ['Journey to the West'],
        'classics:highlight': ['vivid stories of teamwork and courage'],
        'classics:actions': [
          'discuss classic plots and characters together',
          'exchange reading notes and personal reflections'
        ],
        'classics:benefit': ['broaden horizons and deepen cultural understanding'],

        'heritage:object': ['the Great Wall and the Forbidden City'],
        'heritage:highlight': ['classic traditional architecture and centuries-old local history'],
        'heritage:actions': [
          'check opening hours and plan the route ahead',
          'take a guided tour and compare old photos with the sites today'
        ],
        'heritage:benefit': ['raise awareness of cultural heritage protection'],

        'routine:actions': [
          '(encourage students to) keep/keeping regular hours and exercise/exercising daily',
          'upgrade sports facilities and hold regular campus runs',
          'reschedule our visit for next month'
        ],
        'routine:benefit': ['stay energetic and boost study efficiency']
      }
    }
  ];

  window.WRITING_SMALL_SYSTEM_DATA = {
    attribution: 'by Camellia, 南萧极简考研团队（南萧时刻自信冷静）',
    bookends: BOOKENDS,
    bodyByExam: BODY_BY_EXAM,
    storylines: STORYLINES,
    storylinePhraseCn: STORYLINE_PHRASE_CN,
    corpusPresets: CORPUS_PRESETS,
    corpusByExam: CORPUS_BY_EXAM,
    formalGenres: FORMAL_GENRES
  };
})(window);
