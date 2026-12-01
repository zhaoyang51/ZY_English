/**
 * Kaoyan English II Main Application Orchestrator
 * Full In-depth Reading, Mock Exam, Analytics Dashboard & Multi-Format Exporter
 */
(function() {
  const AppState = window.AppState = {
    examType: 'en2', // 'en2' | 'en1'
    year: 2010,
    textId: 1,
    mode: 'practice', // 'practice' | 'review' | 'vocab'
    lastReadingMode: 'practice',
    practiceSubmode: 'step', // 'mock' | 'step'
    reviewSubmode: (function() {
      try { return localStorage.getItem('kaoyan_review_submode') || 'mode1'; } catch(e) { return 'mode1'; }
    })(),
    stepIndex: 0,
    savedStepIndex: null,
    isFullMode: false,
    theme: 'parchment',
    textData: null,
    steps: []
  };

  let textLoadSequence = 0;

  // Study Time Tracker (Heartbeat every 5 seconds)
  const heartbeatTimer = setInterval(() => {
    if (AppState.textData && !document.hidden) {
      window.StorageModule.recordTimeSpent(AppState.year, AppState.textId, 5);
    }
  }, 5000);
  if (heartbeatTimer && typeof heartbeatTimer.unref === 'function') {
    heartbeatTimer.unref();
  }

  // 考研语篇逻辑连接词定位与解题指南库 (Discourse & Question Positioning Signposts)
  const LOGIC_SIGNPOST_DICT = {
    // 1. 转折对比类 (Adversative & Contrast)
    'but': {
      category: '转折对比标志词 (Adversative)',
      focus: '👉 重点聚焦于【but 之后】的内容！',
      strategy: '考研阅读第一铁律：“转折后是核心，转折前是铺垫/让步/大众假象”。作者真正的核心立场与命题答案（尤其是态度题、主旨题、细节题）85% 以上直接取材自 but 之后的表述！转折前内容常被命题人设计为强干扰项。'
    },
    'however': {
      category: '强转折对比标志词 (Contrast)',
      focus: '👉 重点聚焦于【however 之后】的全句核心主干！',
      strategy: '极高频核心题眼！句首或句中 however 标志着全篇或全段论述的重大转向，往往彻底推翻前文预设。解题时需高度聚焦 however 后的谓语动词与褒贬色彩，答案往往在此进行同义替换。'
    },
    'yet': {
      category: '转折对比标志词 (Adversative)',
      focus: '👉 重点聚焦于【yet 之后】的新信息！',
      strategy: '连接句首或从句时表强烈转折，常用于打破前文陈述的“普遍预期”或“传统共识”，引出作者关注的实际矛盾或残酷现实，常考查转折后的因果或事实推论。'
    },
    'nevertheless': {
      category: '高阶让步转折词 (Concession & Contrast)',
      focus: '👉 重点聚焦于【nevertheless 之后】的坚定立场！',
      strategy: '意为“尽管如此，然而”，作者在承认前文困难或反向事实后，依然坚持的结论。重点在于说明尽管存在阻力，后文的核心事实或趋势依然成立。'
    },
    'nonetheless': {
      category: '高阶让步转折词 (Concession & Contrast)',
      focus: '👉 重点聚焦于【nonetheless 之后】的论断！',
      strategy: '同 nevertheless，表强力反折。后文内容为作者破局的核心切入点，常作为正解的核心依据。'
    },
    'whereas': {
      category: '对照对比连词 (Direct Contrast)',
      focus: '👉 重点聚焦于【两事物/两群体的鲜明反差对比】！',
      strategy: '引导鲜明对照，前后两个分句形成强烈的二元对立（如富人 vs 穷人、传统媒体 vs 算法平台）。考题常就两者的反差特征或对立属性设题。'
    },
    'while': {
      category: '对照对比 / 让步连词 (Contrast / Concession)',
      focus: '👉 若表对比，重点在【前后反差】；若引导让步从句，重点在【逗号后的主句】！',
      strategy: 'while 引导句首让步从句时（尽管……），主句才是作者立场重心！若在句中表对照（然而/而），则重点对比两个主体的不同走向。'
    },
    'although': {
      category: '让步状语从句引导词 (Concession)',
      focus: '👉 重点聚焦于【逗号之后的主句】！让步从句只是铺垫！',
      strategy: '考研阅读核心法则：“让步不重要，主句才是宝”。although 引导的从句是作者“退一步承认”的次要或不利事实，主句才是作者真正捍卫的观点与命题出题点。选项若单采从句事实，通常为片面干扰项！'
    },
    'though': {
      category: '让步状语从句引导词 (Concession)',
      focus: '👉 重点聚焦于【逗号之后的主句】！',
      strategy: '逻辑同 although。无论从句位于句首还是句尾，核心信息均落在主句的主干谓语上。'
    },
    'even though': {
      category: '强让步状语从句引导词 (Strong Concession)',
      focus: '👉 重点聚焦于【逗号之后的主句核心主干】！',
      strategy: '即使让步条件极其极端，主句所陈述的事实依然不可动摇。解题紧盯主句。'
    },
    'even if': {
      category: '假设让步连词 (Hypothetical Concession)',
      focus: '👉 重点聚焦于【逗号之后的主句推论】！',
      strategy: '纵使假设成立，主句的结论依然有效。主句往往揭示作者的深刻预警或终极定论。'
    },
    'despite': {
      category: '介词性让步标志 (Concession)',
      focus: '👉 重点聚焦于【despite 短语之后的主句核心】！',
      strategy: '后接名词或短语表让步背景，真正的句意重心和考点均在句子主干。'
    },
    'in spite of': {
      category: '介词性让步标志 (Concession)',
      focus: '👉 重点聚焦于【短语之后的主句核心事实】！',
      strategy: '功能同 despite，让步成分为背景噪音，主干信息为命题题眼。'
    },
    'on the other hand': {
      category: '视角转换与对比 (Aspect Shift)',
      focus: '👉 重点聚焦于【引出的另一侧面或对立观点】！',
      strategy: '常用于多视角探讨或辩证论述，后文常引入对前文观点的反思或替代方案。'
    },
    'on the contrary': {
      category: '完全对立反驳 (Direct Rebuttal)',
      focus: '👉 重点聚焦于【on the contrary 之后的正面主张】！',
      strategy: '彻底否定前文叙述，引出完全相反的真实情况。后文内容为主旨正解之源。'
    },
    'in contrast': {
      category: '鲜明反差对比 (Contrast)',
      focus: '👉 重点聚焦于【对比引出的新事物或新机制】！',
      strategy: '通过鲜明比照烘托主体，重点通常落在后文被重点强调的对象上。'
    },
    'by contrast': {
      category: '鲜明反差对比 (Contrast)',
      focus: '👉 重点聚焦于【对比引出的新事物或新趋势】！',
      strategy: '前后两方形成显著对立，重点在后文引入的新特征。'
    },
    'instead': {
      category: '否定取舍与替代 (Substitution)',
      focus: '👉 重点聚焦于【instead 后面引出的新动作/新方案】！',
      strategy: '前文否定某条死路或旧模式（not...），instead 之后提出真正的出路与解决对策（破局之举），极易作为应对举措或态度题正解。'
    },
    'instead of': {
      category: '否定取舍介词短语 (Substitution)',
      focus: '👉 重点聚焦于【主句谓语动作，而非 instead of 后的被放弃项】！',
      strategy: 'instead of 后面跟的是被抛弃、被否定的对象，主句实施的动作才是重心！切勿选错肯定与否定方向。'
    },
    'rather than': {
      category: '否定取舍连词短语 (Preferential Negation)',
      focus: '👉 重点聚焦于【rather than 之前被肯定/采纳的内容】！',
      strategy: '否定 rather than 之后的内容，肯定其前的内容（宁要前者，不要后者）。解题时警惕偷换肯定对象！'
    },
    // 2. 因果推论类 (Causality)
    'because': {
      category: '直接原因引导词 (Direct Cause)',
      focus: '👉 重点聚焦于【because 之后引出的本质原因与深层机理】！',
      strategy: '考研“因果细节题（Why / Reason）”的黄金定位标！题干问原因时，答案必定直接同义替换 because 引导的内容。警惕“因果倒置”陷阱。'
    },
    'since': {
      category: '已知原因引导词 (Known Cause)',
      focus: '👉 重点聚焦于【原因从句背后的逻辑推导结果】！',
      strategy: '引出显而易见或前文已述的原因，主句往往借助该前提引出更深层次的推断。'
    },
    'therefore': {
      category: '逻辑因果结论词 (Logical Deduction)',
      focus: '👉 重点聚焦于【therefore 之后的总结性结论与推论】！',
      strategy: '段落或全篇的核心论点往往由 therefore 引出！前文均为论据事实铺陈，therefore 后的命题为段落主题句（Topic Sentence）的高频载体。'
    },
    'thus': {
      category: '推论与结果引导词 (Deductive Result)',
      focus: '👉 重点聚焦于【thus 引导的研究结论或总结论断】！',
      strategy: '承接上文推导出的必然结果，常用于学术论文的定性分析或段落收官总结，是推断题与主旨题的极佳线索。'
    },
    'hence': {
      category: '书面因果推论词 (Causal Inference)',
      focus: '👉 重点聚焦于【hence 引出的推导后果】！',
      strategy: '同 thus / therefore，高度概括前文事实所引发的必然连锁反应。'
    },
    'consequently': {
      category: '必然结果标志词 (Direct Consequence)',
      focus: '👉 重点聚焦于【事件造成的实质影响与严重后果】！',
      strategy: '常用于论述某项危机、政策偏差或科技滥用所带来的深远负面效应，细节题高频考点。'
    },
    'as a result': {
      category: '结果短语 (Resulting Outcome)',
      focus: '👉 重点聚焦于【最终导致的事实或社会影响】！',
      strategy: '前因后果结构，答案往往考核前后两者的因果映射关系。'
    },
    'due to': {
      category: '介词性原因短语 (Attributed Cause)',
      focus: '👉 重点聚焦于【due to 后面的核心归因名词】！',
      strategy: '常用于解释现象的病根或体制原因，是原因题的核心定位词。'
    },
    'owing to': {
      category: '介词性原因短语 (Attributed Cause)',
      focus: '👉 重点聚焦于【owing to 后面的具体成因】！',
      strategy: '同 due to，常考查对复杂社会现象的根本原因剖析。'
    },
    'result in': {
      category: '导致结果动词短语 (Cause to Happen)',
      focus: '👉 重点聚焦于【result in 之后产生的最终后果】！',
      strategy: '主语为诱因，宾语为结果。警惕与 result from（起因于）混淆倒置。'
    },
    'result from': {
      category: '归因动词短语 (Originating Cause)',
      focus: '👉 重点聚焦于【result from 之后追溯的根源诱因】！',
      strategy: '主语为现象结果，宾语才是根本原因。'
    },
    // 3. 事实反转与真相揭示 (Fact Shift)
    'in fact': {
      category: '事实反转标志词 (Fact Revelation)',
      focus: '👉 重点聚焦于【in fact 之后揭示的客观真相与新发现】！',
      strategy: '考研顶级命题眼！前文常叙述大众误区、传统成见或表面假象，in fact 之后直接给出最新科学实证或破除神话的真相，选项常以 in fact 后的内容作为唯一正解！'
    },
    'actually': {
      category: '事实反转标志词 (Reality Shift)',
      focus: '👉 重点聚焦于【actually 之后澄清的实际事实】！',
      strategy: '功能同 in fact，用于纠正先前叙述中的模糊认识或错误假说。'
    },
    'as a matter of fact': {
      category: '事实强化反转短语 (Fact Shift)',
      focus: '👉 重点聚焦于【短语之后更进一步的惊人事实】！',
      strategy: '揭露甚至比读者预期更深一层的客观事实，极具考点价值。'
    },
    'indeed': {
      category: '确认强调标志词 (Emphasis & Confirmation)',
      focus: '👉 重点聚焦于【indeed 所确认的核心论断】！',
      strategy: '加强语气，对前文观点的权威性与必然性予以强力确证。'
    },
    // 4. 举例论证 (Exemplification)
    'for example': {
      category: '例证引出标志词 (Exemplification)',
      focus: '👉 重点聚焦于【举例之前（或之后）的中心观点句】！切忌选例子本身！',
      strategy: '考研“例证题”铁律：“就事论事必错，返观论点方对”。for example 后的故事、人名、数字只是论据工具，考题询问“作者提及某人/某事是为了证明什么”，正解必然是 for example 紧邻前一句的论点！'
    },
    'for instance': {
      category: '例证引出标志词 (Exemplification)',
      focus: '👉 重点聚焦于【例子所支撑的上位论点句】！',
      strategy: '功能同 for example，凡是直接复述例子细节的选项90%为偷换论点的干扰项。'
    },
    // 5. 递进与多项并列 (Addition)
    'furthermore': {
      category: '强递进逻辑词 (Progression)',
      focus: '👉 重点聚焦于【递进延伸的更深层影响或第二论据】！',
      strategy: '方向与前句完全一致，论证层层加码。多项推断题常需要结合前句与 furthermore 句进行综合提炼。'
    },
    'moreover': {
      category: '强递进逻辑词 (Progression)',
      focus: '👉 重点聚焦于【补充说明的关键维度】！',
      strategy: '增强论证说服力，前后论点同向共振。'
    },
    'in addition': {
      category: '并列递进短语 (Addition)',
      focus: '👉 重点聚焦于【新增的并列考点信息】！',
      strategy: '常用于多项原因、多项举措或多重威胁的罗列，考查排除题或复合细节题。'
    },
    'besides': {
      category: '补充说明连词 (Addition)',
      focus: '👉 重点聚焦于【额外提出的论据】！',
      strategy: '方向与前述一致，作为辅助支撑材料。'
    },
    // 6. 总结收束 (Conclusion)
    'in conclusion': {
      category: '全文/段落总结收束词 (Conclusion)',
      focus: '👉 重点聚焦于【收官定调的宏观主旨与作者终极态度】！',
      strategy: '全文或末段的核心升华句，是主旨大意题（Title / Main Idea / Purpose）的最权威答案源泉！'
    },
    'to sum up': {
      category: '总结收束短语 (Summary)',
      focus: '👉 重点聚焦于【提炼出的核心主线】！',
      strategy: '概括前文纷繁复杂的讨论，直接给出最终结论。'
    },
    'in summary': {
      category: '总结收束短语 (Summary)',
      focus: '👉 重点聚焦于【浓缩后的核心论点】！',
      strategy: '段末或文末的主旨定位点。'
    },
    'in short': {
      category: '简括收束短语 (In Short)',
      focus: '👉 重点聚焦于【高度浓缩的一句话定论】！',
      strategy: '拨开繁复论据，用最简短有力的话语定性，是提炼段落主旨的利器。'
    },
    'all in all': {
      category: '全面总结短语 (All in All)',
      focus: '👉 重点聚焦于【全盘考量后的终极判定】！',
      strategy: '权衡利弊后作者做出的最终价值判断。'
    },
    // 7. 条件假设与范围限定 (Condition & Scope)
    'as long as': {
      category: '充分条件标志短语 (Condition)',
      focus: '👉 重点聚焦于【as long as 之后的核心前提支撑】！',
      strategy: '意为“只要……就……”，引出后续行动或正向结果得以实现的基石前提。考研常在条件细节题中考查该前提是否成立，缺少此前提则结论落空。'
    },
    'so long as': {
      category: '充分条件标志短语 (Condition)',
      focus: '👉 重点聚焦于【前提条件与后文主句的紧密绑定】！',
      strategy: '功能同 as long as，强调某项结论或趋势只在特定约束条件下成立。'
    },
    'in so far as': {
      category: '限定与范围从句标志 (Scope & Extent)',
      focus: '👉 重点聚焦于【作者界定的适用范围与成立边界】！',
      strategy: '意为“在……范围内；就……而言；只要”，用于对前文论断进行严密的学术限定，强调不能无限泛化，题干常围绕论断的适用范围设题。'
    },
    'so far as': {
      category: '限定与范围从句标志 (Scope & Extent)',
      focus: '👉 重点聚焦于【从句划定的边界限制】！',
      strategy: '功能同 in so far as，常构成 so far as ... is concerned 或 so far as it advances...，重点在范围界定。'
    },
    'as far as': {
      category: '范围限定标志短语 (Scope & Extent)',
      focus: '👉 重点聚焦于【as far as 引出的观察视角与认知范围】！',
      strategy: '常见于 as far as I know / as far as ... goes，表明陈述仅在已知事实范围内有效。'
    },
    'providing': {
      category: '前提条件引导连词 (Condition)',
      focus: '👉 重点聚焦于【providing 之后的必备操作或触发条件】！',
      strategy: '相当于 if / only if（只要；假如），引出某种举措或策略奏效的关键依托，真题常考查正面举措的生效前提。'
    },
    'providing that': {
      category: '前提条件引导短语 (Condition)',
      focus: '👉 重点聚焦于【that 从句陈述的底线条件】！',
      strategy: '同 providing，书面语色彩更浓，强调达成既定目标的必要契机。'
    },
    'provided': {
      category: '前提条件引导词 (Condition)',
      focus: '👉 重点聚焦于【provided 之后设立的前提条款】！',
      strategy: '意为“倘若；在……条件下”，是假设与条件题的关键定位词。'
    },
    'provided that': {
      category: '法定/严密条件短语 (Condition)',
      focus: '👉 重点聚焦于【制度或规则成立的严格前提】！',
      strategy: '常用于法律、监管或经济体制讨论，强调规则落地的前置标准。'
    },
    'unless': {
      category: '否定条件引导词 (Negative Condition)',
      focus: '👉 重点聚焦于【unless 之后的唯一挽救手段（= if not）】！',
      strategy: '考研顶级“逆向设题点”！意为“除非，如果不”。命题人最喜欢通过正反转换命制正解：若不采取 unless 后的行动，灾难必然发生；反之，采取该行动是避免恶果的唯一途径。'
    },
    'only if': {
      category: '唯一必要条件标志 (Necessary Condition)',
      focus: '👉 重点聚焦于【only if 之后的独一无二前提】！',
      strategy: '置于句首时主句必须部分倒装！强调排除其他一切可能性，只有该条件具备时结果才会出现。'
    },
    'if only': {
      category: '虚拟愿望与遗憾感叹 (Wish & Regret)',
      focus: '👉 重点聚焦于【未竟愿望与现实矛盾】！',
      strategy: '后接虚拟语气，表达对现实困境的无奈或对理想状态的强烈期盼。'
    },
    'on condition that': {
      category: '附加条件短语 (Conditional Constraint)',
      focus: '👉 重点聚焦于【双方博弈或政策实施的附加约束】！',
      strategy: '强调权利与义务的对等性，考查在特定约束下的决策逻辑。'
    },
    // 8. 目的与结果 (Purpose & Result)
    'so that': {
      category: '结果与目的状语从句标志 (Purpose & Result)',
      focus: '👉 重点聚焦于【so that 之后的最终达成效果或预期目的】！',
      strategy: '引导目的状语从句（为了，以便）或结果状语从句（以致于，从而使得）。主句为手段方法，so that 之后为最终意图或客观连锁反应，是“因果细节题”与“目的意图题”的双重题眼！'
    },
    'so as to': {
      category: '目的不定式短语 (In order to)',
      focus: '👉 重点聚焦于【行为主体采取举措的直指目标】！',
      strategy: '不引导从句，直接接动词原形，表行为的目的指向。'
    },
    'in order that': {
      category: '庄重目的状语从句 (Purpose)',
      focus: '👉 重点聚焦于【政策设计或战略推行的终极诉求】！',
      strategy: '从句中常含 may, might, can, could 等情态动词，是战略意图考查的定位高地。'
    },
    'in order to': {
      category: '目的动词不定式短语 (Purpose)',
      focus: '👉 重点聚焦于【动词原形表达的核心目标】！',
      strategy: '阅读中最基础且高频的目的表达，直接回答“Why”类设问。'
    },
    // 9. 特殊因果与理据 (Special Causal Links)
    'in that': {
      category: '深层理据引导词 (Deep Reason / Nature)',
      focus: '👉 重点聚焦于【in that 所揭示的事物本质机理】！',
      strategy: '考研极高频书面因果词！意为“因为；在于；原因在于”。前文陈述表面悖论或复杂现象，in that 之后直接刺破核心机理，常作为正解的精准同义改写源！'
    },
    'now that': {
      category: '既成事实前提因果词 (Given Reality)',
      focus: '👉 重点聚焦于【新背景下必然产生的新要求/新格局】！',
      strategy: '意为“既然；由于（现实已经改变）”。强调旧时代已终结，后文引出必须适应的新事实。'
    },
    'given that': {
      category: '客观前提假定引导词 (Established Premise)',
      focus: '👉 重点聚焦于【given that 引出的既定公认背景】！',
      strategy: '以此为不争的前提展开严密推导，考查基于既定现实做出的合理预期。'
    },
    'so': {
      category: '并列因果推论连词 (Causal Inference)',
      focus: '👉 重点聚焦于【so 之后得出的自然推断或行动响应】！',
      strategy: '作为连词连接分句时表“因此，所以”，前句为起因，so 之后为直接引出的推论或顺应发生的行动。'
    },
    // 10. 方式与假设 (Manner & Parallel)
    'as if': {
      category: '方式与虚拟假设引导词 (Hypothetical Manner)',
      focus: '👉 重点聚焦于【生动比喻所映射的现实本质】！',
      strategy: '意为“仿佛，好像”，常用于具象化比喻。选项常考查比喻背后的真实寓意，而非字面假象。'
    },
    'as though': {
      category: '方式与虚拟假设引导词 (Hypothetical Manner)',
      focus: '👉 重点聚焦于【比喻背后的深层心理或社会表象】！',
      strategy: '同 as if，常揭示当事人的认知偏差或社会的虚假繁荣。'
    },
    'as well as': {
      category: '并列递进与主次衬托短语 (Addition & Emphasis)',
      focus: '👉 重点聚焦于【as well as 前项（重点在前者）或并列双项】！',
      strategy: '意为“不仅……而且；以及”。语法上重在强调前面的主体，兼顾后面的陪衬项；但在信息考查时两者均为关键事实。'
    },
    'in particular': {
      category: '特指聚焦标志短语 (Specific Focus)',
      focus: '👉 重点聚焦于【特指点名的典型代表或关键病灶】！',
      strategy: '从宏观泛泛讨论迅速收拢聚焦到最突出的矛盾体，极易成为细节题考查点。'
    },
    'particularly': {
      category: '程度加深与特指标志 (Particularly)',
      focus: '👉 重点聚焦于【最具代表性的个案或群体】！',
      strategy: '同 in particular，重点落在修饰的具体对象上。'
    },
    'above all': {
      category: '首要核心标志短语 (Supreme Priority)',
      focus: '👉 重点聚焦于【排序第一的决定性因素】！',
      strategy: '意为“最重要的是；首要的是”。在多项原因或措施中，作者用 above all 标记最关键的命脉，必然是正解核心！'
    },
    'what is more': {
      category: '加码递进短语 (Progressive Addition)',
      focus: '👉 重点聚焦于【论证进一步深化的新层级】！',
      strategy: '层层递进，推向更深刻的结论。'
    }
  };

  function init() {
    window.ReaderModule.init();
    if (window.StorageModule && window.StorageModule.updateVocabBadge) {
      window.StorageModule.updateVocabBadge();
    }
    // 1. Restore state from localStorage
    const saved = window.StorageModule.loadProgress();
    if (saved) {
      if (saved.examType === 'en1' || saved.examType === 'en2') AppState.examType = saved.examType;
      if (saved.year) AppState.year = Number(saved.year);
      if (saved.textId) AppState.textId = isNaN(Number(saved.textId)) ? saved.textId : Number(saved.textId);
      if (saved.mode === 'practice' || saved.mode === 'review' || saved.mode === 'vocab') {
        AppState.mode = saved.mode;
        if (saved.mode !== 'vocab') {
          AppState.lastReadingMode = saved.mode;
        }
      }
      if (saved.lastReadingMode === 'practice' || saved.lastReadingMode === 'review') {
        AppState.lastReadingMode = saved.lastReadingMode;
      }
      if (saved.practiceSubmode === 'mock' || saved.practiceSubmode === 'step') AppState.practiceSubmode = saved.practiceSubmode;
      if (saved.reviewSubmode === 'mode1' || saved.reviewSubmode === 'mode2') AppState.reviewSubmode = saved.reviewSubmode;
      if (typeof saved.stepIndex === 'number') AppState.savedStepIndex = saved.stepIndex;
      if (saved.theme) AppState.theme = saved.theme;
      if (typeof saved.isFullMode === 'boolean') AppState.isFullMode = saved.isFullMode;
    }

    // 2. Apply theme
    applyTheme(AppState.theme);

    // 3. Setup UI selectors & event listeners
    setupYearDropdown();
    setupEventListeners();
    setupKeyboardShortcuts();
    setupSentenceAndVocabInteractions();
    setupDashboardAndExportModals();
    setupMainSplitResizer();

    // 4. Load initial text
    loadCurrentText();
  }

  function applyTheme(themeName) {
    const hadWritingB = document.body.classList.contains('has-writing-b');
    document.body.className = '';
    if (themeName === 'parchment') document.body.classList.add('theme-parchment');
    if (themeName === 'dark') document.body.classList.add('theme-dark');
    document.body.classList.toggle('mode-review', AppState.mode === 'review');
    document.body.classList.toggle('mode-practice', AppState.mode === 'practice');
    document.body.classList.toggle('mode-vocab', AppState.mode === 'vocab');
    document.body.classList.toggle('mode-writing', AppState.mode === 'writing');
    document.body.classList.toggle('mode-en1', AppState.examType === 'en1' && AppState.mode !== 'vocab' && AppState.mode !== 'writing');
    if (hadWritingB && isInteractiveWritingActive(AppState.textId) && AppState.mode !== 'vocab' && AppState.mode !== 'writing') {
      document.body.classList.add('has-writing-b');
    }

    const themeSelect = document.getElementById('themeSelect');
    if (themeSelect) themeSelect.value = themeName || 'parchment';
  }

  function setupEn1YearDropdown() {
    const examSel = document.getElementById('examTypeSelect');
    if (examSel) examSel.value = 'en1';
    const yearSelect = document.getElementById('yearSelect');
    const manifest = window.KAOYAN_EN1_MANIFEST || [];
    if (!yearSelect || manifest.length === 0) return;

    if (!manifest.some(m => m.year === AppState.year)) {
      const preferred = manifest.find(m => m.year === 2020) || manifest[0];
      AppState.year = preferred.year;
    }

    yearSelect.innerHTML = '';
    manifest.forEach(item => {
      const opt = document.createElement('option');
      opt.value = item.year;
      const tags = [];
      if (item.texts && item.texts.length) tags.push('阅读');
      if (item.hasPartB) tags.push('新题型');
      opt.textContent = `${item.year} 年 (${tags.join('+')})`;
      if (item.year === AppState.year) opt.selected = true;
      yearSelect.appendChild(opt);
    });

    updateEn1TextDropdown();
  }

  function updateEn1TextDropdown() {
    const textSelect = document.getElementById('textSelect');
    const yItem = (window.KAOYAN_EN1_MANIFEST || []).find(m => m.year === AppState.year);
    if (!textSelect || !yItem) return;

    const validIds = [];
    if (Array.isArray(yItem.texts)) {
      yItem.texts.forEach(t => validIds.push(String(t.id)));
    }
    if (yItem.hasPartB) validIds.push('part_b');

    if (!validIds.includes(String(AppState.textId))) {
      if (yItem.texts && yItem.texts.length > 0) {
        AppState.textId = yItem.texts[0].id;
      } else if (yItem.hasPartB) {
        AppState.textId = 'part_b';
      }
    }

    textSelect.innerHTML = '';
    if (yItem.texts && yItem.texts.length > 0) {
      const grpReading = document.createElement('optgroup');
      grpReading.label = '阅读理解 (Text 1-4 · 40分)';
      yItem.texts.forEach(t => {
        const opt = document.createElement('option');
        opt.value = t.id;
        opt.textContent = `Text ${t.id} (${t.q_range}题)`;
        if (String(t.id) === String(AppState.textId)) opt.selected = true;
        grpReading.appendChild(opt);
      });
      textSelect.appendChild(grpReading);
    }

    if (yItem.hasPartB) {
      const optPartB = document.createElement('option');
      optPartB.value = 'part_b';
      optPartB.textContent = '新题型 (41-45题 · 10分)';
      if (String(AppState.textId) === 'part_b') optPartB.selected = true;
      textSelect.appendChild(optPartB);
    }

    textSelect.value = String(AppState.textId);
    syncTextSectionPicker();
  }

  function setupYearDropdown() {
    const examSel = document.getElementById('examTypeSelect');
    if (examSel) examSel.value = AppState.examType || 'en2';
    if (AppState.examType === 'en1') return setupEn1YearDropdown();
    const yearSelect = document.getElementById('yearSelect');
    const manifest = window.KAOYAN_MANIFEST || [];
    if (!yearSelect || manifest.length === 0) return;
    if (!manifest.some(m => m.year === AppState.year)) {
      AppState.year = manifest[0].year;
    }

    yearSelect.innerHTML = '';
    manifest.forEach(item => {
      const opt = document.createElement('option');
      opt.value = item.year;
      opt.textContent = `${item.year} 年`;
      if (item.year === AppState.year) opt.selected = true;
      yearSelect.appendChild(opt);
    });

    updateTextDropdown();
  }


  const WRITING_WORKSPACES = {
    writing_a: {
      partLabel: 'Part A 小作文套写',
      years: [2010, 2011, 2012, 2013, 2014, 2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026],
      storageKey: 'KAOYAN_WRITING_A_TIER',
      defaultTier: '进阶版',
      tiers: [
        { key: '进阶版', label: '进阶版' },
        { key: '速通版', label: '速通版' }
      ],
      getFileUrl: (yNum, tierKey) => encodeURI(`小作文套写/英二_2010-2026_小作文_${tierKey}/英二_${yNum}_小作文_${tierKey}.html`) + '?v=20261128_v1',
      shortcuts: { prevId: 'prev', nextId: 'next', modalId: 'questionModal', modalType: 'hidden' },
      emptyDesc: '《小作文套写》交互版目前收录 2010–2026 年考研英语二真题（含进阶版、速通版）。',
      quickYears: [2026, 2025, 2024, 2023, 2022, 2021, 2020]
    },
    writing_b: {
      partLabel: 'Part B 大作文套写',
      years: [2020, 2021, 2022, 2023, 2024, 2025, 2026],
      storageKey: 'KAOYAN_WRITING_B_TIER',
      defaultTier: '满分版',
      tiers: [
        { key: '满分版', label: '满分版' },
        { key: '简化版', label: '简化版' },
        { key: '速通版_标准版', label: '速通版 · 标准版' },
        { key: '速通版_无脑版', label: '速通版 · 无脑版' }
      ],
      getFileUrl: (yNum, tierKey) => encodeURI(`大作文套写/英二_${yNum}_${tierKey}.html`) + '?v=20261117_nowm_v1',
      shortcuts: { prevId: 'prevButton', nextId: 'nextButton', modalId: 'questionDialog', modalType: 'open' },
      emptyDesc: '《大作文套写》交互版目前收录 2020–2026 年考研英语二真题（含满分版、简化版、速通标准版、速通无脑版）。',
      quickYears: [2026, 2025, 2024, 2023, 2022, 2021, 2020]
    }
  };

  function getWritingTier(partKey) {
    const cfg = WRITING_WORKSPACES[partKey];
    if (!cfg) return '';
    try {
      const saved = localStorage.getItem(cfg.storageKey);
      if (saved && cfg.tiers.some(t => t.key === saved)) return saved;
    } catch (e) {}
    return cfg.defaultTier;
  }

  function isInteractiveWritingActive(partKey) {
    return partKey === 'writing_a' || partKey === 'writing_b';
  }

  function isUnifiedModeHidden() {
    return AppState.examType !== 'en1' &&
      AppState.mode !== 'vocab' &&
      AppState.mode !== 'writing' &&
      ['translation', 'writing_a', 'writing_b'].includes(String(AppState.textId));
  }

  function syncPracticeReviewModeButtons() {
    const hideModeGroup = isUnifiedModeHidden();
    const practiceBtn = document.getElementById('practiceModeBtn');
    const reviewBtn = document.getElementById('reviewModeBtn');
    const vocabBtn = document.getElementById('vocabModeBtn');
    const writingBtn = document.getElementById('writingModeBtn');
    const modeGroup = practiceBtn ? practiceBtn.parentElement : null;
    if (modeGroup) modeGroup.style.display = hideModeGroup ? 'none' : '';
    if (practiceBtn) {
      practiceBtn.disabled = hideModeGroup;
      practiceBtn.classList.toggle('active', !hideModeGroup && AppState.mode === 'practice');
    }
    if (reviewBtn) {
      reviewBtn.disabled = hideModeGroup;
      reviewBtn.classList.toggle('active', !hideModeGroup && AppState.mode === 'review');
    }
    if (vocabBtn) vocabBtn.classList.toggle('active', AppState.mode === 'vocab');
    if (writingBtn) writingBtn.classList.toggle('active', AppState.mode === 'writing');
  }

  function isWritingFrameModalOpen(doc, shortcuts) {
    if (!doc || !shortcuts || !shortcuts.modalId) return false;
    const el = doc.getElementById(shortcuts.modalId);
    if (!el) return false;
    return shortcuts.modalType === 'hidden' ? !el.hidden : Boolean(el.open);
  }

  function hideYuqueAndWritingB(yuqueContainer) {
    document.body.classList.remove('has-writing-b');
    if (!yuqueContainer) return;
    yuqueContainer.classList.remove('writing-b-mode');
    if (yuqueContainer.querySelector('#writingBFrame') || yuqueContainer.querySelector('.writing-b-tier-bar')) {
      yuqueContainer.innerHTML = '';
    }
    yuqueContainer.style.display = 'none';
  }

  function attachWritingFrameShortcuts(frame, shortcuts) {
    if (!frame || !shortcuts) return;
    try {
      const win = frame.contentWindow;
      const doc = frame.contentDocument || (win && win.document);
      if (!win || !doc) return;

      const prevBtn = doc.getElementById(shortcuts.prevId);
      const nextBtn = doc.getElementById(shortcuts.nextId);
      if (prevBtn) prevBtn.title = '快捷键: ←';
      if (nextBtn) nextBtn.title = '快捷键: →';

      if (win.__writingBShortcuts) {
        win.removeEventListener('keydown', win.__writingBShortcuts, true);
      }
      win.__writingBShortcuts = (e) => {
        if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
        if (isWritingFrameModalOpen(doc, shortcuts)) return;
        const target = e.target;
        if (target && target.closest) {
          if (target.closest('input,select,textarea,[contenteditable="true"],[role="separator"]')) return;
        }
        if (e.key === 'ArrowRight' || e.key === 'PageDown') {
          e.preventDefault();
          e.stopImmediatePropagation();
          const nb = doc.getElementById(shortcuts.nextId);
          if (nb && !nb.disabled) nb.click();
        } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
          e.preventDefault();
          e.stopImmediatePropagation();
          const pb = doc.getElementById(shortcuts.prevId);
          if (pb && !pb.disabled) pb.click();
        }
      };
      win.addEventListener('keydown', win.__writingBShortcuts, true);
    } catch (err) {}
  }

  function renderWritingWorkspace(partKey, year) {
    const cfg = WRITING_WORKSPACES[partKey];
    if (!cfg) return;
    const yNum = Number(year);
    const yuqueContainer = document.getElementById('yuqueContainer');
    const mainLayout = document.getElementById('mainLayout');
    const mobileTabsBar = document.getElementById('mobileTabsBar');
    const floatingNavBar = document.getElementById('floatingNavBar');
    const reviewSubmodeGroup = document.getElementById('reviewSubmodeGroup');
    const submodeContainer = document.getElementById('submodeContainer');
    const writing = document.getElementById('writingSection');

    if (writing) {
      writing.inert = true;
      writing.style.display = 'none';
    }
    if (reviewSubmodeGroup) reviewSubmodeGroup.style.display = 'none';
    if (submodeContainer) submodeContainer.style.display = 'none';
    if (mainLayout) mainLayout.style.display = 'none';
    if (mobileTabsBar) mobileTabsBar.style.display = 'none';
    if (floatingNavBar) floatingNavBar.style.display = 'none';

    const examPaper = document.getElementById('examPaper');
    const workspaceContent = document.getElementById('workspaceContent');
    if (examPaper) examPaper.innerHTML = '';
    if (workspaceContent) workspaceContent.innerHTML = '';

    if (!yuqueContainer) return;

    document.body.classList.add('has-writing-b');
    yuqueContainer.classList.add('writing-b-mode');
    yuqueContainer.style.display = 'flex';

    if (!cfg.years.includes(yNum)) {
      yuqueContainer.innerHTML = `
        <div class="yuque-empty-card">
          <h3>${yNum} 年 ${cfg.partLabel}暂未收录</h3>
          <p>${cfg.emptyDesc}</p>
          <div class="writing-b-year-jumps">
            ${cfg.quickYears.map(y => `
              <button type="button" class="writing-b-year-btn" data-year="${y}">前往 ${y} 年</button>
            `).join('')}
          </div>
        </div>
      `;
      yuqueContainer.querySelectorAll('.writing-b-year-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          const targetYear = Number(btn.dataset.year);
          AppState.year = targetYear;
          AppState.savedStepIndex = 0;
          const yearSelect = document.getElementById('yearSelect');
          if (yearSelect) yearSelect.value = String(targetYear);
          loadCurrentText();
        });
      });
      return;
    }

    let currentTier = getWritingTier(partKey);
    const fileUrl = (tierKey) => cfg.getFileUrl(yNum, tierKey);

    yuqueContainer.innerHTML = `
      <div class="writing-b-tier-bar" role="toolbar" aria-label="${cfg.partLabel}版本切换">
        <div class="writing-b-tier-info">
          <span>${yNum} 年 ${cfg.partLabel}</span>
        </div>
        <div class="writing-b-tier-tabs">
          ${cfg.tiers.map(t => `
            <button type="button" class="writing-b-tier-btn ${t.key === currentTier ? 'active' : ''}" data-tier="${t.key}">${t.label}</button>
          `).join('')}
        </div>
      </div>
      <div class="writing-b-frame-wrap">
        <div id="writingBLoadingMask" class="yuque-loading-overlay">
          <div class="yuque-loading-spinner"></div>
          <div style="font-size:14px;color:var(--muted);font-weight:600">正在载入 ${yNum} 年 ${cfg.partLabel}（${currentTier.replace('_', ' · ')}）...</div>
        </div>
        <iframe id="writingBFrame" class="yuque-frame" src="${fileUrl(currentTier)}" title="${yNum} 年考研英语二 ${cfg.partLabel} (${currentTier})"></iframe>
      </div>
    `;

    const frame = document.getElementById('writingBFrame');
    const bindMask = () => {
      const mask = document.getElementById('writingBLoadingMask');
      if (frame) {
        frame.onload = () => {
          attachWritingFrameShortcuts(frame, cfg.shortcuts);
          if (mask) {
            mask.style.opacity = '0';
            setTimeout(() => { if (mask && mask.parentNode) mask.parentNode.removeChild(mask); }, 250);
          }
        };
      }
    };
    bindMask();

    yuqueContainer.querySelectorAll('.writing-b-tier-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const nextTier = btn.dataset.tier;
        if (!nextTier || nextTier === currentTier) return;
        currentTier = nextTier;
        try { localStorage.setItem(cfg.storageKey, currentTier); } catch (e) {}

        yuqueContainer.querySelectorAll('.writing-b-tier-btn').forEach(b => {
          b.classList.toggle('active', b.dataset.tier === currentTier);
        });
        const wrap = yuqueContainer.querySelector('.writing-b-frame-wrap');
        if (wrap) {
          let oldMask = document.getElementById('writingBLoadingMask');
          if (!oldMask) {
            oldMask = document.createElement('div');
            oldMask.id = 'writingBLoadingMask';
            oldMask.className = 'yuque-loading-overlay';
            oldMask.innerHTML = `<div class="yuque-loading-spinner"></div><div style="font-size:14px;color:var(--muted);font-weight:600">正在切换至 ${currentTier.replace('_', ' · ')}...</div>`;
            wrap.insertBefore(oldMask, frame);
          } else {
            oldMask.style.opacity = '1';
          }
        }
        if (frame) {
          frame.title = `${yNum} 年考研英语二 ${cfg.partLabel} (${currentTier})`;
          frame.src = fileUrl(currentTier);
          bindMask();
        }
      });
    });
  }

  function updateTextDropdown() {
    if (AppState.examType === 'en1') return updateEn1TextDropdown();
    const textSelect = document.getElementById('textSelect');
    const yItem = (window.KAOYAN_MANIFEST || []).find(m => m.year === AppState.year);
    if (!textSelect || !yItem) return;

    textSelect.innerHTML = '';

    // 1. Section I Use of English (完形填空)
    const optCloze = document.createElement('option');
    optCloze.value = 'use_of_english';
    optCloze.textContent = '完形填空 (1-20题 · 10分)';
    if (String(AppState.textId) === 'use_of_english') optCloze.selected = true;
    textSelect.appendChild(optCloze);

    // 2. Section II Part A Reading Comprehension (传统阅读 Text 1-4)
    const grpReading = document.createElement('optgroup');
    grpReading.label = '传统阅读理解 (Text 1-4 · 40分)';
    yItem.texts.forEach(t => {
      const opt = document.createElement('option');
      opt.value = t.id;
      opt.textContent = `Text ${t.id} (${t.q_range}题)`;
      if (String(t.id) === String(AppState.textId)) opt.selected = true;
      grpReading.appendChild(opt);
    });
    textSelect.appendChild(grpReading);

    // 3. Section II Part B Matching (新题型)
    const optPartB = document.createElement('option');
    optPartB.value = 'part_b';
    optPartB.textContent = '新题型 (41-45题 · 10分)';
    if (String(AppState.textId) === 'part_b') optPartB.selected = true;
    textSelect.appendChild(optPartB);

    // 4. Section III Translation (英译汉)
    const optTrans = document.createElement('option');
    optTrans.value = 'translation';
    optTrans.textContent = '英译汉 (46题 · 15分)';
    if (String(AppState.textId) === 'translation') optTrans.selected = true;
    textSelect.appendChild(optTrans);

    // 5. Section IV Writing (写作 Part A & Part B)
    const grpWriting = document.createElement('optgroup');
    grpWriting.label = '写作 (Part A & Part B · 25分)';
    const optWritingA = document.createElement('option');
    optWritingA.value = 'writing_a';
    optWritingA.textContent = 'Part A 小作文 (47题 · 10分)';
    if (String(AppState.textId) === 'writing_a') optWritingA.selected = true;
    grpWriting.appendChild(optWritingA);

    const optWritingB = document.createElement('option');
    optWritingB.value = 'writing_b';
    optWritingB.textContent = 'Part B 大作文 (48题 · 15分)';
    if (String(AppState.textId) === 'writing_b') optWritingB.selected = true;
    grpWriting.appendChild(optWritingB);

    textSelect.appendChild(grpWriting);

    textSelect.value = String(AppState.textId);
    syncTextSectionPicker();
  }

  function escapePickerHtml(str) {
    return String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function buildTextSectionPickerGroups() {
    if (AppState.examType === 'en1') {
      const yItem = (window.KAOYAN_EN1_MANIFEST || []).find(m => m.year === AppState.year);
      if (!yItem) return [];
      const groups = [];
      if (yItem.texts && yItem.texts.length > 0) {
        groups.push({
          label: '阅读理解 · Part A',
          score: '40分',
          layout: 'grid',
          items: yItem.texts.map(t => ({
            value: String(t.id),
            title: `Text ${t.id}`,
            meta: `${t.q_range}题`,
            triggerLabel: `阅读 Text ${t.id} (${t.q_range}题)`
          }))
        });
      }
      if (yItem.hasPartB) {
        groups.push({
          label: '新题型 · Part B',
          score: '10分',
          layout: 'stack',
          items: [{
            value: 'part_b',
            title: '新题型',
            meta: '41-45题',
            triggerLabel: '新题型 (41-45题)'
          }]
        });
      }
      return groups;
    }

    const yItem = (window.KAOYAN_MANIFEST || []).find(m => m.year === AppState.year);
    if (!yItem) return [];
    return [
      {
        label: 'Section I · 知识运用',
        score: '10分',
        layout: 'stack',
        items: [{
          value: 'use_of_english',
          title: '完形填空',
          meta: '1-20题',
          triggerLabel: '完形填空 (1-20题)'
        }]
      },
      {
        label: 'Section II · 阅读理解',
        score: '40分',
        layout: 'grid',
        items: (yItem.texts || []).map(t => ({
          value: String(t.id),
          title: `Text ${t.id}`,
          meta: `${t.q_range}题`,
          triggerLabel: `Text ${t.id} (${t.q_range}题)`
        }))
      },
      {
        label: 'Section II · 新题型',
        score: '10分',
        layout: 'stack',
        items: [{
          value: 'part_b',
          title: '新题型',
          meta: '41-45题',
          triggerLabel: '新题型 (41-45题)'
        }]
      },
      {
        label: 'Section III · 翻译',
        score: '15分',
        layout: 'stack',
        items: [{
          value: 'translation',
          title: '英译汉',
          meta: '46题',
          triggerLabel: '英译汉 (46题)'
        }]
      },
      {
        label: 'Section IV · 写作',
        score: '25分',
        layout: 'grid',
        items: [
          {
            value: 'writing_a',
            title: 'Part A 小作文',
            meta: '47题 · 10分',
            triggerLabel: 'Part A 小作文'
          },
          {
            value: 'writing_b',
            title: 'Part B 大作文',
            meta: '48题 · 15分',
            triggerLabel: 'Part B 大作文'
          }
        ]
      }
    ];
  }

  function closeTextSectionPicker() {
    const menu = document.getElementById('textSectionMenu');
    const btn = document.getElementById('textPickerBtn');
    if (menu) menu.classList.remove('open');
    if (btn) btn.setAttribute('aria-expanded', 'false');
  }

  function syncTextSectionPicker() {
    const picker = document.getElementById('textSectionPicker');
    const btn = document.getElementById('textPickerBtn');
    const textSelect = document.getElementById('textSelect');
    if (!picker || !btn || !textSelect) return;

    picker.classList.add('enhanced');
    const isHidden = textSelect.style.display === 'none';
    picker.style.display = isHidden ? 'none' : '';
    if (isHidden) {
      closeTextSectionPicker();
      return;
    }

    const groups = buildTextSectionPickerGroups();
    const curVal = String(AppState.textId);
    let activeTriggerLabel = '';

    groups.forEach(g => {
      g.items.forEach(it => {
        if (it.value === curVal) activeTriggerLabel = it.triggerLabel;
      });
    });
    if (!activeTriggerLabel && textSelect.selectedOptions && textSelect.selectedOptions[0]) {
      activeTriggerLabel = textSelect.selectedOptions[0].textContent;
    }
    btn.textContent = activeTriggerLabel || '选择篇章';

    const menu = document.getElementById('textSectionMenu');
    if (menu) {
      menu.innerHTML = groups.map(g => `
        <div class="sp-group">
          <div class="sp-group-header">
            <span>${escapePickerHtml(g.label)}</span>
            ${g.score ? `<span class="sp-group-score">${escapePickerHtml(g.score)}</span>` : ''}
          </div>
          <div class="${g.layout === 'grid' ? 'sp-grid-2' : 'sp-stack'}">
            ${g.items.map(it => `
              <button type="button" class="sp-item ${it.value === curVal ? 'active' : ''}" data-sp-value="${escapePickerHtml(it.value)}" role="option" aria-selected="${it.value === curVal ? 'true' : 'false'}">
                <span class="sp-item-title">${escapePickerHtml(it.title)}</span>
                <span class="sp-item-meta">${escapePickerHtml(it.meta)}</span>
              </button>
            `).join('')}
          </div>
        </div>
      `).join('');
    }
  }

  function initTextSectionPicker() {
    const btn = document.getElementById('textPickerBtn');
    const textSelect = document.getElementById('textSelect');
    if (!btn || !textSelect || btn.__spBound) return;
    btn.__spBound = true;

    let menu = document.getElementById('textSectionMenu');
    if (!menu) {
      menu = document.createElement('div');
      menu.id = 'textSectionMenu';
      menu.className = 'section-picker-menu';
      menu.setAttribute('role', 'listbox');
      document.body.appendChild(menu);
    }

    btn.addEventListener('click', e => {
      e.stopPropagation();
      const willOpen = !menu.classList.contains('open');
      if (!willOpen) {
        closeTextSectionPicker();
        return;
      }
      syncTextSectionPicker();
      const rect = btn.getBoundingClientRect();
      const menuW = 316;
      const left = Math.max(10, Math.min(window.innerWidth - menuW - 10, rect.left));
      menu.style.left = `${left}px`;
      menu.style.top = `${Math.round(rect.bottom + 6)}px`;
      menu.classList.add('open');
      btn.setAttribute('aria-expanded', 'true');
    });

    menu.addEventListener('click', e => {
      const itemBtn = e.target.closest('[data-sp-value]');
      if (!itemBtn) return;
      const val = itemBtn.getAttribute('data-sp-value');
      closeTextSectionPicker();
      if (textSelect.value !== val) {
        textSelect.value = val;
        textSelect.dispatchEvent(new Event('change', { bubbles: true }));
      }
    });

    document.addEventListener('pointerdown', e => {
      if (!menu.classList.contains('open')) return;
      if (menu.contains(e.target) || btn.contains(e.target)) return;
      closeTextSectionPicker();
    });

    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && menu.classList.contains('open')) {
        closeTextSectionPicker();
      }
    });

    window.addEventListener('resize', closeTextSectionPicker);
  }

  async function loadCurrentText() {
    const sequence = ++textLoadSequence;
    const year = AppState.year;
    const textId = AppState.textId;
    applyTheme(AppState.theme);

    // 优先启动与全自动记忆：若上次退出或当前处于【写作宝典】模式，彻底解耦真题试卷网络加载，0ms 直接启动写作系统
    if (AppState.mode === 'writing') {
      AppState.textData = null;
      AppState.steps = [];
      AppState.stepIndex = 0;
      updateTextDropdown();
      updateJumpDropdown();
      updateUIControls();

      const status = document.getElementById('dataLoadStatus');
      const layout = document.getElementById('mainLayout');
      const vocab = document.getElementById('vocabSection');
      const writing = document.getElementById('writingSection');
      const yuqueContainer = document.getElementById('yuqueContainer');
      const reviewSubmodeGroup = document.getElementById('reviewSubmodeGroup');
      const submodeContainer = document.getElementById('submodeContainer');
      const mobileTabsBar = document.getElementById('mobileTabsBar');
      const floatingNavBar = document.getElementById('floatingNavBar');

      if (status) status.hidden = true;
      if (layout) {
        layout.inert = false;
        layout.setAttribute('aria-busy', 'false');
        layout.style.display = 'none';
      }
      if (vocab) {
        vocab.inert = true;
        vocab.style.visibility = 'hidden';
        vocab.style.display = 'none';
      }
      hideYuqueAndWritingB(yuqueContainer);
      if (writing) {
        writing.inert = true;
        writing.style.display = 'none';
      }
      if (reviewSubmodeGroup) reviewSubmodeGroup.style.display = 'none';
      if (submodeContainer) submodeContainer.style.display = 'none';
      if (mobileTabsBar) mobileTabsBar.style.display = 'none';
      if (floatingNavBar) floatingNavBar.style.display = 'none';

      document.body.className = '';
      if (AppState.theme === 'parchment') document.body.classList.add('theme-parchment');
      if (AppState.theme === 'dark') document.body.classList.add('theme-dark');
      document.body.classList.add('mode-writing');

      const practiceBtn = document.getElementById('practiceModeBtn');
      const reviewBtn = document.getElementById('reviewModeBtn');
      const vocabBtn = document.getElementById('vocabModeBtn');
      const writingBtn = document.getElementById('writingModeBtn');
      if (practiceBtn && practiceBtn.parentElement) practiceBtn.parentElement.style.display = '';
      if (practiceBtn) { practiceBtn.disabled = false; practiceBtn.classList.remove('active'); }
      if (reviewBtn) { reviewBtn.disabled = false; reviewBtn.classList.remove('active'); }
      if (vocabBtn) vocabBtn.classList.remove('active');
      if (writingBtn) writingBtn.classList.add('active');

      if (writing) {
        writing.inert = false;
        writing.style.visibility = '';
        writing.style.display = '';
        writing.scrollTop = 0;
      }

      if (window.WritingModule) {
        window.WritingModule.init('writingSection', AppState.year);
      }

      updateUIControls();
      saveState();
      return;
    }

    // 优先启动与全自动记忆：若上次退出或当前处于【单词背诵】模式，彻底解耦真题试卷网络加载，0ms 直接启动词库
    if (AppState.mode === 'vocab') {
      AppState.textData = null;
      AppState.steps = [];
      AppState.stepIndex = 0;
      updateTextDropdown();
      updateJumpDropdown();
      updateUIControls();

      const status = document.getElementById('dataLoadStatus');
      const layout = document.getElementById('mainLayout');
      const vocab = document.getElementById('vocabSection');
      const writing = document.getElementById('writingSection');
      const yuqueContainer = document.getElementById('yuqueContainer');
      const reviewSubmodeGroup = document.getElementById('reviewSubmodeGroup');
      const submodeContainer = document.getElementById('submodeContainer');
      const mobileTabsBar = document.getElementById('mobileTabsBar');
      const floatingNavBar = document.getElementById('floatingNavBar');

      if (status) status.hidden = true;
      if (layout) {
        layout.inert = false;
        layout.setAttribute('aria-busy', 'false');
        layout.style.display = 'none';
      }
      hideYuqueAndWritingB(yuqueContainer);
      if (writing) {
        writing.inert = true;
        writing.style.display = 'none';
      }
      if (reviewSubmodeGroup) reviewSubmodeGroup.style.display = 'none';
      if (submodeContainer) submodeContainer.style.display = 'none';
      if (mobileTabsBar) mobileTabsBar.style.display = 'none';
      if (floatingNavBar) floatingNavBar.style.display = 'none';

      document.body.className = '';
      if (AppState.theme === 'parchment') document.body.classList.add('theme-parchment');
      if (AppState.theme === 'dark') document.body.classList.add('theme-dark');
      document.body.classList.add('mode-vocab');

      const practiceBtn = document.getElementById('practiceModeBtn');
      const reviewBtn = document.getElementById('reviewModeBtn');
      const vocabBtn = document.getElementById('vocabModeBtn');
      if (practiceBtn && practiceBtn.parentElement) practiceBtn.parentElement.style.display = '';
      if (practiceBtn) { practiceBtn.disabled = false; practiceBtn.classList.remove('active'); }
      if (reviewBtn) { reviewBtn.disabled = false; reviewBtn.classList.remove('active'); }
      if (vocabBtn) vocabBtn.classList.add('active');

      if (vocab) {
        vocab.inert = false;
        vocab.style.visibility = '';
        vocab.style.display = '';
      }

      if (window.VocabModule) {
        window.VocabModule.init('vocabSection');
      }

      updateUIControls();
      saveState();

      // 在后台空闲时静默预加载当年真题，用户后续切回做题时直接秒开
      if (typeof window !== 'undefined' && window.DataLoader && window.DataLoader.loadYear) {
        const idlePrefetch = () => window.DataLoader.loadYear(year).catch(() => {});
        if ('requestIdleCallback' in window) {
          window.requestIdleCallback(idlePrefetch, { timeout: 3500 });
        } else {
          setTimeout(idlePrefetch, 1500);
        }
      }
      return;
    }

    AppState.textData = null;
    AppState.steps = [];
    AppState.stepIndex = 0;
    updateTextDropdown();
    updateJumpDropdown();
    updateUIControls();
    const status = document.getElementById('dataLoadStatus');
    const layout = document.getElementById('mainLayout');
    const vocab = document.getElementById('vocabSection');
    const writing = document.getElementById('writingSection');
    layout.inert = true;
    vocab.inert = true;
    vocab.style.visibility = 'hidden';
    if (writing) {
      writing.inert = true;
      writing.style.display = 'none';
    }
    layout.setAttribute('aria-busy', 'true');
    document.getElementById('examPaper').textContent = '';
    document.getElementById('workspaceContent').textContent = '';
    status.hidden = false;
    status.textContent = `正在加载 ${year} 年资料…`;

    let isSpecialSection = false;
    try {
      // Keep switching between already loaded texts synchronous; only new years wait.
      const yData = AppState.examType === 'en1'
        ? (window.DataLoader.peekEn1(year) || await window.DataLoader.loadEn1Year(year))
        : (window.DataLoader.peek(year) || await window.DataLoader.loadYear(year));
      if (sequence !== textLoadSequence) return;

      if (textId === 'use_of_english') {
        const clozeData = yData.use_of_english;
        if (!clozeData) throw new Error('该年份尚未配置完形填空数据');
        AppState.textData = clozeData;
        isSpecialSection = true;
      } else if (textId === 'part_b') {
        const partbData = yData.part_b;
        if (!partbData) throw new Error('该年份尚未配置新题型数据');
        AppState.textData = partbData;
        isSpecialSection = true;
      } else if (textId === 'translation') {
        const transData = yData.translation;
        if (!transData) throw new Error('该年份尚未配置翻译数据');
        AppState.textData = transData;
        isSpecialSection = true;
      } else if (textId === 'writing_a' || textId === 'writing_b') {
        AppState.textData = { text_id: textId, year: year };
        isSpecialSection = true;
      } else {
        const text = yData.texts.find(t => String(t.text_id) === String(textId));
        if (!text) throw new Error('未找到该篇阅读资料');
        AppState.textData = text;
      }

      status.hidden = true;
      layout.inert = false;
      vocab.inert = false;
      vocab.style.visibility = '';
      layout.setAttribute('aria-busy', 'false');
    } catch (error) {
      if (sequence !== textLoadSequence) return;
      layout.setAttribute('aria-busy', 'false');
      status.textContent = `${year} 年资料加载失败，可重试或选择其他年份。`;
      const retry = document.createElement('button');
      retry.id = 'retryDataLoadBtn';
      retry.className = 'btn';
      retry.textContent = '重新加载';
      retry.onclick = () => loadCurrentText();
      status.appendChild(retry);
      return;
    }

    document.body.classList.toggle('mode-review', AppState.mode === 'review');
    document.body.classList.toggle('mode-practice', AppState.mode === 'practice');
    document.body.classList.toggle('mode-vocab', AppState.mode === 'vocab');
    document.body.classList.toggle('mode-writing', AppState.mode === 'writing');
    document.body.classList.toggle('mode-en1', AppState.examType === 'en1' && AppState.mode !== 'vocab' && AppState.mode !== 'writing');
    if (layout) layout.classList.remove('trans-single-col-review');
    document.body.classList.remove('has-trans-review');

    // Update Mode button active states
    syncPracticeReviewModeButtons();

    const yuqueContainer = document.getElementById('yuqueContainer');
    const reviewSubmodeGroup = document.getElementById('reviewSubmodeGroup');
    const mainLayout = document.getElementById('mainLayout');
    const mobileTabsBar = document.getElementById('mobileTabsBar');
    const floatingNavBar = document.getElementById('floatingNavBar');
    const submodeContainer = document.getElementById('submodeContainer');

    // English I Authentic Exam Paper Mode
    if (AppState.examType === 'en1' && window.En1PaperRenderer) {
      hideYuqueAndWritingB(yuqueContainer);
      if (writing) {
        writing.inert = true;
        writing.style.display = 'none';
      }
      if (reviewSubmodeGroup) reviewSubmodeGroup.style.display = 'none';
      if (submodeContainer) submodeContainer.style.display = 'none';
      if (floatingNavBar) floatingNavBar.style.display = 'none';
      if (mainLayout) mainLayout.style.display = '';
      if (mobileTabsBar) mobileTabsBar.style.display = '';

      window.En1PaperRenderer.render(AppState.textData, year, textId, AppState.mode);
      updateUIControls();
      saveState();
      return;
    }

    // Special section rendering delegation (完形, 新题型, 翻译, Part A 小作文, Part B 大作文)
    if (isSpecialSection) {
      if (isInteractiveWritingActive(textId)) {
        renderWritingWorkspace(textId, year);
        updateUIControls();
        saveState();
        return;
      }

      hideYuqueAndWritingB(yuqueContainer);
      if (writing) {
        writing.inert = true;
        writing.style.display = 'none';
      }
      if (reviewSubmodeGroup) reviewSubmodeGroup.style.display = 'none';
      if (submodeContainer) submodeContainer.style.display = 'none';
      if (mainLayout) mainLayout.style.display = '';

      if (textId === 'use_of_english' && window.ClozeRenderer) {
        window.ClozeRenderer.render(AppState.textData, year, AppState.mode);
      } else if (textId === 'part_b' && window.MatchingRenderer) {
        window.MatchingRenderer.render(AppState.textData, year, AppState.mode);
      } else if (textId === 'translation' && window.TranslationRenderer) {
        window.TranslationRenderer.render(AppState.textData, year, AppState.mode);
        if (AppState.targetSentenceInfo) {
          const transSent = findSentenceInText(AppState.textData, AppState.targetSentenceInfo.sentence, AppState.targetSentenceInfo.word, AppState.targetSentenceInfo.sid);
          if (transSent) {
            setTimeout(() => {
              window.TranslationRenderer.highlightSentence(transSent.sid);
            }, 120);
            showToast(`🎯 已跳转并定位到翻译第 ${transSent.sid} 句`);
          }
          AppState.targetSentenceInfo = null;
        }
      } else if (textId === 'writing_a' && window.WritingRenderer) {
        window.WritingRenderer.render(year, 'writing_a', AppState.mode);
      }
      updateUIControls();
      saveState();
      return;
    }

    if (AppState.mode === 'vocab') {
      hideYuqueAndWritingB(yuqueContainer);
      if (writing) {
        writing.inert = true;
        writing.style.display = 'none';
      }
      if (reviewSubmodeGroup) reviewSubmodeGroup.style.display = 'none';
      if (submodeContainer) submodeContainer.style.display = 'none';
      if (mainLayout) mainLayout.style.display = 'none';

      if (window.VocabModule) {
        window.VocabModule.init('vocabSection');
      }
      updateUIControls();
      saveState();
      return;
    }

    // --- Reading Comprehension (考研英语二阅读理解) ---
    const readingKey = `${year}_text${textId}`;
    const textName = `Text ${textId}`;

    // 1. 阅读做题模式：直接替换为语雀做题模式 HTML，删除原做题模式
    if (AppState.mode === 'practice') {
      if (submodeContainer) submodeContainer.style.display = 'none';
      if (reviewSubmodeGroup) reviewSubmodeGroup.style.display = 'none';
      if (mainLayout) mainLayout.style.display = 'none';
      if (mobileTabsBar) mobileTabsBar.style.display = 'none';
      if (floatingNavBar) floatingNavBar.style.display = 'none';

      if (yuqueContainer) {
        document.body.classList.remove('has-writing-b');
        yuqueContainer.classList.remove('writing-b-mode');
        yuqueContainer.style.display = 'block';
        const pFile = window.YuqueManifest && window.YuqueManifest.practice && window.YuqueManifest.practice[readingKey];
        if (pFile) {
          yuqueContainer.innerHTML = `
            <div id="yuqueLoadingMask" class="yuque-loading-overlay">
              <div class="yuque-loading-spinner"></div>
              <div style="font-size:14px;color:var(--muted);font-weight:600">正在载入 ${year} ${textName} 做题卷...</div>
            </div>
            <iframe id="yuquePracticeFrame" class="yuque-frame" src="${encodeURI('英二做题和复盘模式/' + pFile)}" title="${year} ${textName} 做题模式"></iframe>
          `;
          const frame = document.getElementById('yuquePracticeFrame');
          const mask = document.getElementById('yuqueLoadingMask');
          if (frame && mask) {
            frame.onload = () => {
              mask.style.opacity = '0';
              setTimeout(() => { if (mask && mask.parentNode) mask.parentNode.removeChild(mask); }, 300);
            };
          }
          attachYuqueFrameShortcuts(frame);
        } else {
          yuqueContainer.innerHTML = `
            <div class="yuque-empty-card">
              <div class="empty-icon">📖</div>
              <h3>本篇待更新</h3>
              <p>语雀开源大观暂未收录【${year} 年 ${textName}】的做题模式 HTML 文件。</p>
              <p style="margin-top:10px;font-size:13px;color:var(--muted)">你可以选择其他已收录年份与篇目（如 2010 Text 1/3/4、2012 全四篇等）进行练习。</p>
            </div>
          `;
        }
      }
      updateUIControls();
      saveState();
      return;
    }

    // 2. 阅读复盘模式：分为模式 1（网站现有复盘）与模式 2（语雀复盘 HTML）
    if (AppState.mode === 'review') {
      if (submodeContainer) submodeContainer.style.display = 'none';
      if (reviewSubmodeGroup) {
        reviewSubmodeGroup.style.display = 'inline-flex';
        const r1Btn = document.getElementById('reviewMode1Btn');
        const r2Btn = document.getElementById('reviewMode2Btn');
        if (r1Btn) r1Btn.classList.toggle('active', AppState.reviewSubmode === 'mode1');
        if (r2Btn) r2Btn.classList.toggle('active', AppState.reviewSubmode === 'mode2');
      }

      // 复盘模式 2：语雀复盘 HTML
      if (AppState.reviewSubmode === 'mode2') {
        if (mainLayout) mainLayout.style.display = 'none';
        if (mobileTabsBar) mobileTabsBar.style.display = 'none';
        if (floatingNavBar) floatingNavBar.style.display = 'none';

        if (yuqueContainer) {
          document.body.classList.remove('has-writing-b');
          yuqueContainer.classList.remove('writing-b-mode');
          yuqueContainer.style.display = 'block';
          const rFile = window.YuqueManifest && window.YuqueManifest.review && window.YuqueManifest.review[readingKey];
          if (rFile) {
            yuqueContainer.innerHTML = `
              <div id="yuqueReviewLoadingMask" class="yuque-loading-overlay">
                <div class="yuque-loading-spinner"></div>
                <div style="font-size:14px;color:var(--muted);font-weight:600">正在载入 ${year} ${textName} 大观复盘卷...</div>
              </div>
              <iframe id="yuqueReviewFrame" class="yuque-frame" src="${encodeURI('英二做题和复盘模式/' + rFile)}" title="${year} ${textName} 复盘模式2"></iframe>
            `;
            const frame = document.getElementById('yuqueReviewFrame');
            const mask = document.getElementById('yuqueReviewLoadingMask');
            if (frame && mask) {
              frame.onload = () => {
                mask.style.opacity = '0';
                setTimeout(() => { if (mask && mask.parentNode) mask.parentNode.removeChild(mask); }, 300);
              };
            }
            attachYuqueFrameShortcuts(frame);
          } else {
            yuqueContainer.innerHTML = `
              <div class="yuque-empty-card">
                <div class="empty-icon">📑</div>
                <h3>本篇复盘模式 2 待更新</h3>
                <p>语雀开源大观暂未收录【${year} 年 ${textName}】的复盘模式 2 HTML 文件。</p>
                <p style="margin-top:10px;font-size:13px;color:var(--muted)">建议切换至【模式 1 (系统复盘)】继续研读，或选择其他年份篇目。</p>
              </div>
            `;
          }
        }
        updateUIControls();
        saveState();
        return;
      }

      // 复盘模式 1：网站现有的系统精细复盘模式
      hideYuqueAndWritingB(yuqueContainer);
      if (writing) {
        writing.inert = true;
        writing.style.display = 'none';
      }
      if (mainLayout) mainLayout.style.display = '';
      if (mobileTabsBar) mobileTabsBar.style.display = '';
      if (floatingNavBar) floatingNavBar.style.display = 'flex';
    }

    // Render left panel authentic exam paper for Mode 1 review
    window.ReaderModule.renderExamPaper(AppState.textData, 'examPaper');

    // Build review steps dynamically from pure JSON via QuizModule
    AppState.steps = window.QuizModule.buildReviewSteps(AppState.textData);

    let jumpTargetSentence = null;
    let targetWord = null;
    if (AppState.targetSentenceInfo && AppState.textData) {
      targetWord = AppState.targetSentenceInfo.word;
      jumpTargetSentence = findSentenceInText(
        AppState.textData,
        AppState.targetSentenceInfo.sentence,
        AppState.targetSentenceInfo.word,
        AppState.targetSentenceInfo.sid
      );
      if (jumpTargetSentence && AppState.mode === 'review' && Array.isArray(AppState.textData.sentences) && AppState.steps) {
        const sentsInPara = AppState.textData.sentences.filter(s => s.pid === jumpTargetSentence.pid);
        const sIdx = sentsInPara.findIndex(s => s.sid === jumpTargetSentence.sid);
        const stepIdx = AppState.steps.findIndex(st => st.section === 2 && st.meta && st.meta.para === jumpTargetSentence.pid && st.meta.sentence === sIdx);
        if (stepIdx >= 0) {
          AppState.stepIndex = stepIdx;
          AppState.savedStepIndex = null;
        }
      }
    } else if (AppState.savedStepIndex !== null && AppState.savedStepIndex >= 0 && AppState.savedStepIndex < AppState.steps.length) {
      AppState.stepIndex = AppState.savedStepIndex;
      AppState.savedStepIndex = null;
    } else {
      AppState.stepIndex = 0;
    }

    updateJumpDropdown();
    renderCurrentStep({ forceTop: true });
    updateUIControls();
    saveState();

    if (jumpTargetSentence) {
      AppState.targetSentenceInfo = null;
      setTimeout(() => {
        highlightSentenceOnLeftPanel(jumpTargetSentence.sid, targetWord);
      }, 120);
      const paraLabel = (jumpTargetSentence.pid !== undefined && jumpTargetSentence.pid !== null) ? `第 ${jumpTargetSentence.pid + 1} 段` : '';
      showToast(`🎯 已跳转并定位到${paraLabel}原句`);
    }
  }

  function updateJumpDropdown() {
    const jumpSelect = document.getElementById('jumpSelect');
    if (!jumpSelect) return;

    jumpSelect.innerHTML = '<option value="">📑 章节跳转</option>';
    const seenSections = new Set();

    AppState.steps.forEach((st, idx) => {
      let secName = '';
      if (AppState.mode === 'practice') {
        secName = st.section || `步骤 ${idx + 1}`;
      } else {
        const secTitles = ['0. 方法论总览', '1. 重点词汇库', '2. 精读与长难句', '3. 题目命题复盘', '4. 语篇与新题型', '5. 写作语料库'];
        secName = secTitles[st.section] || `Section ${st.section}`;
      }

      if (!seenSections.has(secName)) {
        seenSections.add(secName);
        const opt = document.createElement('option');
        opt.value = idx;
        opt.textContent = secName;
        jumpSelect.appendChild(opt);
      }

      if (AppState.mode === 'review' && st.section === 3 && st.meta && st.meta.qid && st.meta.form === 'overview') {
        const opt = document.createElement('option');
        opt.value = idx;
        opt.textContent = `　↳ 第 ${st.meta.qid} 题命题复盘`;
        jumpSelect.appendChild(opt);
      }
    });
  }

  function smartScrollWorkspace(forceTop = false, prevScrollTop = 0) {
    const rightScroll = document.getElementById('rightScroll');
    const wsContent = document.getElementById('workspaceContent');

    if (window.innerWidth > 900) {
      if (!rightScroll) return;
      if (forceTop) {
        rightScroll.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      // 方案 A：【完全就地保持（纯无感原地刷新，0 像素位移）】
      // 无论翻到哪一行或哪一处，换步时彻底不执行页面回滚，精确保持用户视线聚焦位置
      rightScroll.scrollTop = prevScrollTop;
      requestAnimationFrame(() => {
        if (rightScroll && !forceTop) {
          rightScroll.scrollTop = prevScrollTop;
        }
      });
    } else {
      // 移动端全屏流式滚动适配：就地保持滚动条
      if (!wsContent) return;
      if (forceTop) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      window.scrollTo({ top: prevScrollTop, behavior: 'instant' });
      requestAnimationFrame(() => {
        if (!forceTop) {
          window.scrollTo({ top: prevScrollTop, behavior: 'instant' });
        }
      });
    }
  }

  function applyVocabPreferences() {
    const viewPref = (window.StorageModule && window.StorageModule.getVocabViewPreference)
      ? window.StorageModule.getVocabViewPreference()
      : 'grid';
    const maskPref = (window.StorageModule && window.StorageModule.getVocabMaskPreference)
      ? window.StorageModule.getVocabMaskPreference()
      : false;

    document.querySelectorAll('.vocab-matrix-wrap').forEach(wrap => {
      // 1. View toggle buttons & views
      wrap.querySelectorAll('.vocab-view-toggle button').forEach(b => {
        b.classList.toggle('active', b.getAttribute('data-view') === viewPref);
      });
      const gridView = wrap.querySelector('.vocab-grid-view');
      const tableView = wrap.querySelector('.vocab-table-view');
      if (viewPref === 'table') {
        if (gridView) gridView.style.display = 'none';
        if (tableView) tableView.style.display = 'block';
      } else {
        if (gridView) gridView.style.display = 'block';
        if (tableView) tableView.style.display = 'none';
      }

      // 2. Masking state & toggle button
      wrap.classList.toggle('mask-active', maskPref);
      const maskBtn = wrap.querySelector('.vocab-mask-toggle');
      if (maskBtn) {
        const icon = maskBtn.querySelector('.mask-icon');
        const label = maskBtn.querySelector('.mask-label');
        if (icon) icon.textContent = maskPref ? '👁️' : '🙈';
        if (label) label.textContent = maskPref ? '退出自测模式' : '自测遮挡模式';
      }
    });
  }
  window.applyVocabPreferences = applyVocabPreferences;

  function renderCurrentStep(options = {}) {
    if (!AppState.textData) return;
    if (AppState.mode === 'practice' && AppState.practiceSubmode === 'mock') {
      window.QuizModule.renderMockExam(AppState.textData, 'workspaceContent');
      return;
    }

    // 在 DOM 树替换前精准捕获用户真实视线滚动高度（防止 innerHTML 赋值瞬间被浏览器内核强制重置为 0）
    const rightScroll = document.getElementById('rightScroll');
    const prevScrollTop = (window.innerWidth > 900 && rightScroll)
      ? rightScroll.scrollTop
      : (window.pageYOffset || document.documentElement.scrollTop || 0);

    if (AppState.isFullMode) {
      window.QuizModule.renderFull(AppState.steps, 'workspaceContent');
      applyVocabPreferences();
      if (options.forceTop) {
        smartScrollWorkspace(true, 0);
      }
      return;
    }

    const step = AppState.steps[AppState.stepIndex];
    if (!step) return;

    window.QuizModule.renderStep(step, AppState.stepIndex, AppState.steps.length, 'workspaceContent', AppState.textData);
    window.ReaderModule.applySettings();

    // Apply Section 1 Vocabulary preferences (persisting view type & mask state across steps)
    applyVocabPreferences();

    // 方案 A：【完全就地保持（纯无感原地刷新，0 像素位移）】
    smartScrollWorkspace(options.forceTop, prevScrollTop);

    // Auto mark completed if reached last step
    if (AppState.stepIndex >= AppState.steps.length - 2) {
      window.StorageModule.markTextCompleted(AppState.year, AppState.textId);
    }
  }

  function updateUIControls() {
    const prevBtn = document.getElementById('prevBtn');
    const nextBtn = document.getElementById('nextBtn');
    const floatPrevBtn = document.getElementById('floatPrevBtn');
    const floatNextBtn = document.getElementById('floatNextBtn');
    const progressText = document.getElementById('progressText');
    const floatProgressText = document.getElementById('floatProgressText');
    const toggleAllBtn = document.getElementById('toggleAllBtn');
    const floatingNavBar = document.getElementById('floatingNavBar');

    const isMock = AppState.mode === 'practice' && AppState.practiceSubmode === 'mock';
    const isVocab = AppState.mode === 'vocab';
    const isWritingPart = AppState.textId === 'writing_a' || AppState.textId === 'writing_b';
    const isSpecial = typeof AppState.textId === 'string' && ['use_of_english', 'part_b', 'translation', 'writing_a', 'writing_b'].includes(AppState.textId);
    if (AppState.examType === 'en1' && !isVocab && AppState.mode !== 'writing') {
      const textSelect = document.getElementById('textSelect');
      const jumpSelect = document.getElementById('jumpSelect');
      const stepNavGroup = prevBtn ? prevBtn.parentElement : null;
      const submodeBox = document.getElementById('submodeContainer');
      const revSubGroup = document.getElementById('reviewSubmodeGroup');
      if (textSelect) textSelect.style.display = '';
      syncTextSectionPicker();
      if (jumpSelect) jumpSelect.style.display = 'none';
      if (stepNavGroup) stepNavGroup.style.display = 'none';
      if (floatingNavBar) floatingNavBar.style.display = 'none';
      if (toggleAllBtn) toggleAllBtn.style.display = 'none';
      if (submodeBox) submodeBox.style.display = 'none';
      if (revSubGroup) revSubGroup.style.display = 'none';
      const en1Label = AppState.textId === 'part_b' ? '英一 · 新题型 (41-45)' : `英一 · Text ${AppState.textId}`;
      if (progressText) {
        progressText.style.display = '';
        progressText.textContent = en1Label;
      }
      if (floatProgressText) floatProgressText.textContent = en1Label;
      saveState();
      return;
    }
    const submodeContainer = document.getElementById('submodeContainer');
    const unavailable = !AppState.textData;
    const practiceBtn = document.getElementById('practiceModeBtn');
    syncPracticeReviewModeButtons();

    const textSelect = document.getElementById('textSelect');
    const jumpSelect = document.getElementById('jumpSelect');
    const stepNavGroup = prevBtn ? prevBtn.parentElement : null;

    if (AppState.mode === 'writing') {
      if (textSelect) textSelect.style.display = 'none';
      syncTextSectionPicker();
      if (jumpSelect) jumpSelect.style.display = 'none';
      if (stepNavGroup) stepNavGroup.style.display = 'none';
      if (floatingNavBar) floatingNavBar.style.display = 'none';
      if (toggleAllBtn) toggleAllBtn.style.display = 'none';
      if (submodeContainer) submodeContainer.style.display = 'none';
      if (progressText) progressText.style.display = 'none';
      if (floatProgressText) floatProgressText.style.display = 'none';
      return;
    } else {
      if (textSelect) textSelect.style.display = '';
    }

    syncTextSectionPicker();
    if (isSpecial) {
      if (prevBtn) prevBtn.disabled = true;
      if (nextBtn) nextBtn.disabled = true;
      if (floatPrevBtn) floatPrevBtn.disabled = true;
      if (floatNextBtn) floatNextBtn.disabled = true;
      if (stepNavGroup) stepNavGroup.style.display = isWritingPart ? 'none' : '';
      if (jumpSelect) jumpSelect.style.display = isWritingPart ? 'none' : '';
      if (floatingNavBar) floatingNavBar.style.display = 'none';
      if (toggleAllBtn) toggleAllBtn.style.display = 'none';
      if (submodeContainer) submodeContainer.style.display = 'none';
      const labelMap = {
        'use_of_english': '完形填空 (1-20题)',
        'part_b': '新题型 (41-45题)',
        'translation': '英译汉 (46题)',
        'writing_a': 'Part A 小作文 (47题)',
        'writing_b': 'Part B 大作文 (48题)'
      };
      const secLabel = labelMap[AppState.textId] || '专项试卷';
      if (progressText) {
        progressText.style.display = isWritingPart ? 'none' : '';
        progressText.textContent = secLabel;
      }
      if (floatProgressText) floatProgressText.textContent = secLabel;
      saveState();
      return;
    }

    for (const id of ['resetBtn', 'toggleAllBtn', 'jumpSelect', 'btnExpCurrentAnki', 'btnExpNotesMd']) {
      const control = document.getElementById(id);
      if (control) control.disabled = unavailable;
    }

    const isYuqueActive = !isSpecial && !isVocab && (AppState.mode === 'practice' || (AppState.mode === 'review' && AppState.reviewSubmode === 'mode2'));

    if (isYuqueActive) {
      if (prevBtn) prevBtn.disabled = true;
      if (nextBtn) nextBtn.disabled = true;
      if (floatPrevBtn) floatPrevBtn.disabled = true;
      if (floatNextBtn) floatNextBtn.disabled = true;
      if (stepNavGroup) stepNavGroup.style.display = 'none';
      if (jumpSelect) jumpSelect.style.display = 'none';
      if (floatingNavBar) floatingNavBar.style.display = 'none';
      if (toggleAllBtn) toggleAllBtn.style.display = 'none';
      if (submodeContainer) submodeContainer.style.display = 'none';
      if (progressText) {
        progressText.textContent = '';
        progressText.style.display = 'none';
      }
      if (floatProgressText) floatProgressText.textContent = '';
      saveState();
      return;
    }

    if (stepNavGroup) stepNavGroup.style.display = '';
    if (jumpSelect) jumpSelect.style.display = '';
    if (progressText) progressText.style.display = '';

    if (submodeContainer) {
      submodeContainer.style.display = (AppState.mode === 'practice') ? 'inline-flex' : 'none';
    }

    if (floatingNavBar) {
      floatingNavBar.style.display = (isMock || isVocab) ? 'none' : 'flex';
    }

    const isFirst = unavailable || AppState.stepIndex <= 0;
    const isLast = unavailable || AppState.stepIndex >= AppState.steps.length - 1;
    const isFull = AppState.isFullMode;

    if (prevBtn) prevBtn.disabled = isMock || isVocab || isFull || isFirst;
    if (nextBtn) nextBtn.disabled = isMock || isVocab || isFull || isLast;
    if (floatPrevBtn) floatPrevBtn.disabled = isMock || isVocab || isFull || isFirst;
    if (floatNextBtn) floatNextBtn.disabled = isMock || isVocab || isFull || isLast;

    let progStr = '';
    if (isVocab) {
      progStr = '单词背诵';
    } else if (isMock) {
      progStr = '全卷模考';
    } else {
      progStr = `${AppState.stepIndex + 1} / ${AppState.steps.length}`;
    }
    if (progressText) progressText.textContent = progStr;
    if (floatProgressText) floatProgressText.textContent = progStr;
    if (unavailable) {
      if (progressText) progressText.textContent = '资料未就绪';
      if (floatProgressText) floatProgressText.textContent = '资料未就绪';
    }

    if (toggleAllBtn) {
      toggleAllBtn.style.display = isMock ? 'none' : 'inline-flex';
      toggleAllBtn.textContent = AppState.isFullMode ? '返回分步' : '显示全部';
      toggleAllBtn.classList.toggle('active', AppState.isFullMode);
    }

    // Dynamic Module Tracker
    if (jumpSelect && jumpSelect.options.length > 1) {
      let matchedVal = '';
      for (let i = 1; i < jumpSelect.options.length; i++) {
        const optVal = Number(jumpSelect.options[i].value);
        if (AppState.stepIndex >= optVal) {
          matchedVal = jumpSelect.options[i].value;
        } else {
          break;
        }
      }
      if (matchedVal !== '') {
        jumpSelect.value = matchedVal;
      }
    }

    saveState();
  }

  function saveState() {
    if (!AppState.textData && AppState.mode !== 'vocab' && AppState.mode !== 'writing') return;
    window.StorageModule.saveProgress({
      examType: AppState.examType || 'en2',
      year: AppState.year,
      textId: AppState.textId,
      mode: AppState.mode,
      lastReadingMode: AppState.lastReadingMode || 'practice',
      practiceSubmode: AppState.practiceSubmode,
      reviewSubmode: AppState.reviewSubmode,
      stepIndex: AppState.stepIndex,
      theme: AppState.theme,
      isFullMode: AppState.isFullMode
    });
  }

  // Setup Dashboard and Exporter Modals
  function setupDashboardAndExportModals() {
    const statsBtn = document.getElementById('statsBtn');
    const exportBtn = document.getElementById('exportBtn');
    const statsModal = document.getElementById('statsModal');
    const exportModal = document.getElementById('exportModal');
    const closeStatsBtn = document.getElementById('closeStatsBtn');
    const closeExportBtn = document.getElementById('closeExportBtn');

    if (statsBtn && statsModal) {
      statsBtn.onclick = () => {
        renderStatsModal();
        statsModal.classList.add('show');
      };
    }

    if (closeStatsBtn && statsModal) {
      closeStatsBtn.onclick = () => statsModal.classList.remove('show');
    }

    if (exportBtn && exportModal) {
      exportBtn.onclick = () => exportModal.classList.add('show');
    }

    if (closeExportBtn && exportModal) {
      closeExportBtn.onclick = () => exportModal.classList.remove('show');
    }

    // Export Triggers
    const btnExpCurrentAnki = document.getElementById('btnExpCurrentAnki');
    const btnExpAllAnki = document.getElementById('btnExpAllAnki');
    const btnExpNotesMd = document.getElementById('btnExpNotesMd');
    const btnExpMistakesMd = document.getElementById('btnExpMistakesMd');
    const vocabBookBtn = document.getElementById('vocabBookBtn');
    const vocabBookModal = document.getElementById('vocabBookModal');
    const closeVocabBookBtn = document.getElementById('closeVocabBookBtn');
    const btnStartVocabBookRecite = document.getElementById('btnStartVocabBookRecite');
    const btnClearVocabBook = document.getElementById('btnClearVocabBook');
    const btnExportVocabBook = document.getElementById('btnExportVocabBook');
    const btnImportVocabBook = document.getElementById('btnImportVocabBook');
    const btnSyncOpenProgress = document.getElementById('btnSyncOpenProgress');
    const btnSyncOpenBook = document.getElementById('btnSyncOpenBook');
    const cloudSyncBtn = document.getElementById('cloudSyncBtn');

    if (cloudSyncBtn) {
      cloudSyncBtn.onclick = () => {
        if (window.CloudSyncModule && typeof window.CloudSyncModule.openModal === 'function') {
          window.CloudSyncModule.openModal();
        }
      };
    }

    if (btnExportVocabBook) {
      btnExportVocabBook.onclick = () => {
        if (window.VocabSyncUI) window.VocabSyncUI.open('vocabBook', 'export');
      };
    }

    if (btnImportVocabBook) {
      btnImportVocabBook.onclick = () => {
        if (window.VocabSyncUI) window.VocabSyncUI.open('vocabBook', 'import');
      };
    }

    if (btnSyncOpenProgress) {
      btnSyncOpenProgress.onclick = () => {
        if (exportModal) exportModal.classList.remove('show');
        if (window.VocabSyncUI) window.VocabSyncUI.open('progress', 'export');
      };
    }

    if (btnSyncOpenBook) {
      btnSyncOpenBook.onclick = () => {
        if (exportModal) exportModal.classList.remove('show');
        if (window.VocabSyncUI) window.VocabSyncUI.open('vocabBook', 'export');
      };
    }

    if (vocabBookBtn && vocabBookModal) {
      vocabBookBtn.onclick = () => {
        renderVocabBookModal();
        vocabBookModal.classList.add('show');
      };
    }

    if (closeVocabBookBtn && vocabBookModal) {
      closeVocabBookBtn.onclick = () => vocabBookModal.classList.remove('show');
    }

    if (btnStartVocabBookRecite) {
      btnStartVocabBookRecite.onclick = () => {
        if (vocabBookModal) vocabBookModal.classList.remove('show');
        AppState.mode = 'vocab';
        loadCurrentText();
        if (window.VocabModule && window.VocabModule.switchToBookmarked) {
          window.VocabModule.switchToBookmarked();
        }
      };
    }

    if (btnClearVocabBook) {
      btnClearVocabBook.onclick = () => {
        if (confirm('确认清空您的生词本吗？所有收藏的真题词汇将被移除且无法恢复。')) {
          window.StorageModule.clearVocabBook();
          renderVocabBookModal();
        }
      };
    }

    if (btnExpCurrentAnki) {
      btnExpCurrentAnki.onclick = () => {
        window.ExporterModule.exportCurrentTextAnki(AppState.textData);
        exportModal.classList.remove('show');
      };
    }

    if (btnExpAllAnki) {
      btnExpAllAnki.onclick = () => {
        window.ExporterModule.exportAllSavedVocabAnki();
        exportModal.classList.remove('show');
      };
    }

    if (btnExpNotesMd) {
      btnExpNotesMd.onclick = () => {
        window.ExporterModule.exportMarkdownNotes(AppState.textData);
        exportModal.classList.remove('show');
      };
    }

    if (btnExpMistakesMd) {
      btnExpMistakesMd.onclick = () => {
        window.ExporterModule.exportMistakesBook();
        exportModal.classList.remove('show');
      };
    }
  }

  function renderStatsModal() {
    const metrics = window.StorageModule.getDashboardMetrics();
    const statsContainer = document.getElementById('statsModalBody');
    if (!statsContainer) return;

    const hours = Math.floor(metrics.totalTimeSpentSec / 3600);
    const mins = Math.floor((metrics.totalTimeSpentSec % 3600) / 60);
    const timeStr = hours > 0 ? `${hours}小时${mins}分` : `${mins}分钟`;

    // Build Progress Heatmap (Dynamic for all available years)
    let heatmapHtml = '';
    const manifest = window.KAOYAN_MANIFEST || [];
    const years = manifest.length > 0 ? manifest.map(m => m.year) : Array.from({length: 17}, (_, i) => 2010 + i);
    const startYr = years.length > 0 ? years[0] : 2010;
    const endYr = years.length > 0 ? years[years.length - 1] : 2026;
    const totalTexts = metrics.totalTexts || (years.length * 4);

    years.forEach(yr => {
      let chipsHtml = '';
      for (let tId = 1; tId <= 4; tId++) {
        const key = `${yr}_${tId}`;
        const tStat = metrics.textsMap[key];
        let chipCls = 'heatmap-text-chip';
        let chipTitle = `${yr} Text ${tId} (未开始)`;

        if (tStat) {
          if (tStat.completed) {
            chipCls += ' completed';
            chipTitle = `${yr} Text ${tId} (已精读完成)`;
          } else if (typeof tStat.accuracy === 'number') {
            chipCls += ' tested';
            chipTitle = `${yr} Text ${tId} (模考完成: ${tStat.accuracy}%)`;
          }
        }

        chipsHtml += `<span class="${chipCls}" title="${chipTitle}" onclick="window.jumpToText(${yr}, ${tId})">T${tId}</span>`;
      }

      heatmapHtml += `
        <div class="heatmap-year-card">
          <div class="heatmap-year-title">${yr} 年</div>
          <div class="heatmap-texts-row">${chipsHtml}</div>
        </div>
      `;
    });

    statsContainer.innerHTML = `
      <div class="stats-metrics-grid">
        <div class="stat-box">
          <div class="stat-lbl">总精读进度</div>
          <div class="stat-val">${metrics.completedCount} / ${totalTexts} <span style="font-size:0.5em;color:var(--muted)">(${metrics.progressPercent}%)</span></div>
        </div>
        <div class="stat-box">
          <div class="stat-lbl">模考平均正确率</div>
          <div class="stat-val">${metrics.avgAccuracy}%</div>
        </div>
        <div class="stat-box">
          <div class="stat-lbl">专注学习时长</div>
          <div class="stat-val">${timeStr}</div>
        </div>
        <div class="stat-box">
          <div class="stat-lbl">生词本 / 待攻克错题</div>
          <div class="stat-val">${metrics.vocabCount} <span style="font-size:0.5em;color:var(--muted)">/ ${metrics.mistakesCount}题</span></div>
        </div>
      </div>

      <h4 style="margin-bottom:12px;font-size:1.05em">📅 ${startYr}-${endYr} 全景学习进度矩阵 (点击直达篇章)</h4>
      <div class="heatmap-grid">${heatmapHtml}</div>
    `;
  }

  window.jumpToText = function(year, textId) {
    AppState.year = year;
    AppState.textId = textId;
    AppState.savedStepIndex = 0;
    setupYearDropdown();
    loadCurrentText();
    const statsModal = document.getElementById('statsModal');
    if (statsModal) statsModal.classList.remove('show');
  };

  function escapeAttr(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function findSentenceInText(textData, sentenceText, word, givenSid) {
    if (!textData) return null;
    const sentences = Array.isArray(textData.sentences) ? textData.sentences : [];
    if (sentences.length === 0) return null;

    // 1. Explicit givenSid if provided and matches
    if (givenSid !== undefined && givenSid !== null && givenSid !== '') {
      const matchBySid = sentences.find(s => String(s.sid) === String(givenSid));
      if (matchBySid) return matchBySid;
    }

    const clean = s => (s || '')
      .toLowerCase()
      .replace(/[“’”"']/g, '')
      .replace(/[.,\/#!$%\^&\*;:{}=\-_`~()]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    const cleanInput = clean(sentenceText);
    const cleanWord = (word || '').toLowerCase().trim();

    // 2. High-precision full or prefix match on cleaned sentence
    if (cleanInput && cleanInput.length > 8) {
      // Direct exact equality or substring
      let bestMatch = sentences.find(s => {
        const cs = clean(s.text);
        return cs.includes(cleanInput) || cleanInput.includes(cs);
      });
      if (bestMatch) return bestMatch;

      // Prefix match (first 25 characters)
      const inputPrefix = cleanInput.slice(0, 25);
      bestMatch = sentences.find(s => clean(s.text).includes(inputPrefix));
      if (bestMatch) return bestMatch;
    }

    // 3. Fallback: match by target word and overlap tokens
    if (cleanWord) {
      try {
        const re = new RegExp(`\\b${cleanWord.replace(/[.*+?^${}()|[\\]\\]/g, '\\$&')}\\b`, 'i');
        const wordMatches = sentences.filter(s => re.test(s.text || ''));
        if (wordMatches.length === 1) return wordMatches[0];
        if (wordMatches.length > 1 && cleanInput) {
          const inputTokens = cleanInput.split(' ').filter(t => t.length > 3);
          let maxScore = -1;
          let best = wordMatches[0];
          for (const s of wordMatches) {
            const cs = clean(s.text);
            const score = inputTokens.filter(t => cs.includes(t)).length;
            if (score > maxScore) {
              maxScore = score;
              best = s;
            }
          }
          return best;
        }
      } catch (e) {}
    }

    return null;
  }
  window.findSentenceInText = findSentenceInText;

  function jumpToArticleSentence({ year, textId, word, sentence, sid, pid }) {
    const y = Number(year);
    const t = textId;
    if (!y || !t) return;

    const modal = document.getElementById('vocabBookModal');
    if (modal) modal.classList.remove('show');

    AppState.targetSentenceInfo = {
      year: y,
      textId: t,
      word: word || '',
      sentence: sentence || '',
      sid: (sid !== undefined && sid !== null && sid !== '') ? Number(sid) : null,
      pid: (pid !== undefined && pid !== null && pid !== '') ? Number(pid) : null
    };

    AppState.year = y;
    AppState.textId = t;
    AppState.mode = 'review';
    AppState.savedStepIndex = 0;
    setupYearDropdown();
    loadCurrentText();
  }
  window.jumpToArticleSentence = jumpToArticleSentence;

  function getVocabRelations(w) {
    if (!window.KAOYAN_VOCAB_RELATIONS || !w) return null;
    const wLow = String(w).toLowerCase().trim();
    return window.KAOYAN_VOCAB_RELATIONS[wLow] ||
           window.KAOYAN_VOCAB_RELATIONS[String(w).trim()] ||
           window.KAOYAN_VOCAB_RELATIONS[wLow.replace(/s$/, '')] ||
           window.KAOYAN_VOCAB_RELATIONS[wLow.replace(/ed$/, '')] ||
           window.KAOYAN_VOCAB_RELATIONS[wLow.replace(/ing$/, '')] ||
           null;
  }
  window.getVocabRelations = getVocabRelations;
  window.renderVocabBookModal = renderVocabBookModal;

  function renderVocabBookModal(filterSearch = '') {
    const body = document.getElementById('vocabBookModalBody');
    if (!body) return;

    if (!window.KAOYAN_VOCAB_RELATIONS && typeof window !== 'undefined' && window.DataLoader && window.DataLoader.loadVocabRelations) {
      window.DataLoader.loadVocabRelations().then(() => {
        const input = document.getElementById('vocabBookSearchInput');
        renderVocabBookModal(input ? input.value : filterSearch);
      }).catch(() => {});
    }

    const list = window.StorageModule.getVocabBook();
    const countEl = document.getElementById('vocabBookTotalCount');
    if (countEl) countEl.textContent = list.length;

    if (list.length === 0) {
      body.innerHTML = `
        <div style="text-align:center;padding:48px 16px;color:var(--muted)">
          <div style="font-size:3.2em;margin-bottom:12px">📚</div>
          <h3 style="font-size:1.15em;font-weight:700;color:var(--ink);margin-bottom:8px">您的生词本空空如也</h3>
          <p style="font-size:0.92em;line-height:1.6;max-width:440px;margin:0 auto">在精读真题文章时，遇到生词点击查看释义，点击释义卡片上的 <strong>「☆ 收藏生词」</strong>，即可将带有<strong>真题出处与完整原句</strong>的词汇收录到您的专属生词本中！</p>
        </div>
      `;
      return;
    }

    const onlyWithSentences = localStorage.getItem('kaoyan_vocab_book_only_sentences') === 'true';
    let fontSize = Number(localStorage.getItem('kaoyan_vocab_book_font_size')) || 17;
    let modulesState = { sentences: true, lookalikes: true, phrases: true, synAnt: true };
    try {
      const savedMods = JSON.parse(localStorage.getItem('kaoyan_vocab_book_modules'));
      if (savedMods && typeof savedMods === 'object') {
        modulesState = { ...modulesState, ...savedMods };
      }
    } catch(e) {}

    const sLower = filterSearch.toLowerCase().trim();
    const filtered = list.filter(item => {
      const cleanWord = item.word.trim();
      const rel = getVocabRelations(cleanWord);
      if (onlyWithSentences) {
        const hasSent = Boolean((item.sentence && item.sentence.trim()) || (rel && rel.sentences && rel.sentences.length > 0));
        if (!hasSent) return false;
      }
      if (!sLower) return true;
      if (item.word.toLowerCase().includes(sLower)) return true;
      if (item.def && item.def.toLowerCase().includes(sLower)) return true;
      if (item.sentence && item.sentence.toLowerCase().includes(sLower)) return true;
      if (rel) {
        if (rel.lookalikes && rel.lookalikes.some(l => l.word.toLowerCase().includes(sLower) || (l.def && l.def.includes(sLower)))) return true;
        if (rel.phrases && rel.phrases.some(p => p.phrase.toLowerCase().includes(sLower) || (p.def && p.def.includes(sLower)))) return true;
        if (rel.synonyms && rel.synonyms.some(s => s.word.toLowerCase().includes(sLower) || (s.def && s.def.includes(sLower)))) return true;
        if (rel.antonyms && rel.antonyms.some(a => a.word.toLowerCase().includes(sLower) || (a.def && a.def.includes(sLower)))) return true;
        if (rel.sentences && rel.sentences.some(st => st.text.toLowerCase().includes(sLower) || (st.translation && st.translation.includes(sLower)))) return true;
      }
      return false;
    });

    if (countEl) {
      if (filtered.length !== list.length) {
        countEl.innerHTML = `${list.length} 个重点生词 <span style="font-size:0.85em;color:var(--muted);font-weight:normal">(当前展示 <strong>${filtered.length}</strong> 词)</span>`;
      } else {
        countEl.textContent = `${list.length}`;
      }
    }

    // Sort by latest added first
    const sorted = [...filtered].sort((a, b) => (b.time || 0) - (a.time || 0));

    const hideClasses = [];
    if (!modulesState.sentences) hideClasses.push('hide-sentences');
    if (!modulesState.lookalikes) hideClasses.push('hide-lookalikes');
    if (!modulesState.phrases) hideClasses.push('hide-phrases');
    if (!modulesState.synAnt) hideClasses.push('hide-synant');

    let html = `
      <div class="vocab-book-toolbar-container">
        <div class="vocab-book-search-row">
          <div style="position:relative;flex:1;min-width:260px">
            <input type="text" id="vocabBookSearchInput" class="vocab-search-input" style="width:100%;font-size:1.02em;padding:9px 14px 9px 36px;border-radius:10px" placeholder="🔍 检索生词、大纲释义、形近词、真题词组或原句..." value="${escapeAttr(filterSearch)}">
            <span class="vocab-search-icon" style="position:absolute;left:12px;top:50%;transform:translateY(-50%);color:var(--muted)">🔍</span>
          </div>

          <div class="vocab-book-font-control">
            <span class="vbf-label">字号:</span>
            <button class="toolbar-btn vbf-btn" id="btnVocabBookFontDec" title="缩小生词本字号 (A-)">A-</button>
            <span class="font-size-badge vbf-badge" id="vocabBookFontBadge">${fontSize}px</span>
            <button class="toolbar-btn vbf-btn" id="btnVocabBookFontInc" title="放大生词本字号 (A+)">A+</button>
            <button class="toolbar-btn vbf-btn" id="btnVocabBookFontReset" title="恢复默认字号 (17px)" style="font-size:0.8em;padding:2px 7px">默认</button>
          </div>
        </div>

        <div class="vocab-book-filter-row">
          <div class="vbf-modules-group">
            <span class="vbf-filter-label">显示模块:</span>
            <button class="vbf-module-pill ${modulesState.sentences ? 'active' : ''}" data-module="sentences" title="点击展开/隐藏 历年真题原句">
              <span class="vbf-check-icon">${modulesState.sentences ? '✔' : '➕'}</span> 📖 真题原句
            </button>
            <button class="vbf-module-pill ${modulesState.lookalikes ? 'active' : ''}" data-module="lookalikes" title="点击展开/隐藏 真题形近词辨析">
              <span class="vbf-check-icon">${modulesState.lookalikes ? '✔' : '➕'}</span> 🔍 形近词辨析
            </button>
            <button class="vbf-module-pill ${modulesState.phrases ? 'active' : ''}" data-module="phrases" title="点击展开/隐藏 真题搭配词组">
              <span class="vbf-check-icon">${modulesState.phrases ? '✔' : '➕'}</span> 🔗 搭配词组
            </button>
            <button class="vbf-module-pill ${modulesState.synAnt ? 'active' : ''}" data-module="synAnt" title="点击展开/隐藏 考点近义词与对立反义词">
              <span class="vbf-check-icon">${modulesState.synAnt ? '✔' : '➕'}</span> 🔄 近/反义词
            </button>
          </div>

          <div class="vbf-quick-actions">
            <button class="vbf-quick-btn" id="btnVocabBookSentencesOnly" title="仅显示真题原句，隐藏其他拓展">仅看原句</button>
            <button class="vbf-quick-btn" id="btnVocabBookSelectAllModules" title="显示所有拓展模块">全部显示</button>
            <label class="vbf-only-sentences-label" title="勾选后只展示包含真题原句的词汇">
              <input type="checkbox" id="chkOnlyWithSentences" ${onlyWithSentences ? 'checked' : ''}>
              <span>仅含原句词</span>
            </label>
          </div>
        </div>
      </div>
      <div class="vocab-book-list ${hideClasses.join(' ')}" style="font-size:${fontSize}px">
    `;

    if (sorted.length === 0) {
      html += `<div style="text-align:center;padding:24px;color:var(--muted)">未找到匹配 "${escapeAttr(filterSearch)}" 的生词或拓展考点</div>`;
    } else {
      sorted.forEach(item => {
        const prov = item.year ? `${item.year} 年 · Text ${item.textId}` : '考研真题';
        const cleanWord = item.word.trim();
        const relData = getVocabRelations(cleanWord);

        // Highlight helper
        const highlightWord = (sentenceText, targetW) => {
          if (!sentenceText) return '';
          try {
            const re = new RegExp(`\\b(${targetW.replace(/[.*+?^${}()|[\\]\\]/g, '\\$&')}[a-zA-Z]*)\\b`, 'gi');
            return sentenceText.replace(re, '<span class="vocab-highlight">$1</span>');
          } catch(e) {
            return escapeAttr(sentenceText);
          }
        };

        // 1. 形近词 (Lookalikes)
        let lookalikesHtml = '';
        if (relData && relData.lookalikes && relData.lookalikes.length > 0) {
          lookalikesHtml = `
            <div class="vocab-rel-block block-lookalikes">
              <div class="vocab-rel-header lookalikes">
                <span>🔍 真题形近词辨析</span>
                <span style="font-size:0.85em;font-weight:normal;opacity:0.8">英二高频拼写易混</span>
              </div>
              <div class="vocab-rel-pills">
                ${relData.lookalikes.map(lk => `
                  <div class="vocab-rel-pill" title="${escapeAttr(lk.prov)}: ${escapeAttr(lk.def)}">
                    <span class="pill-word">${escapeAttr(lk.word)}</span>
                    <span class="pill-def">${escapeAttr(lk.def)}</span>
                    <span class="pill-prov">${escapeAttr(lk.prov)}</span>
                    <span class="pill-speak btn-speak-word" data-word="${escapeAttr(lk.word)}" title="朗读该形近词">🔊</span>
                  </div>
                `).join('')}
              </div>
            </div>
          `;
        }

        // 2. 词组 (Phrases)
        let phrasesHtml = '';
        if (relData && relData.phrases && relData.phrases.length > 0) {
          phrasesHtml = `
            <div class="vocab-rel-block block-phrases">
              <div class="vocab-rel-header phrases">
                <span>🔗 真题搭配词组</span>
                <span style="font-size:0.85em;font-weight:normal;opacity:0.8">考场高频固定搭配</span>
              </div>
              <div>
                ${relData.phrases.map(ph => `
                  <div class="vocab-rel-phrase-item">
                    <span class="phrase-en">${escapeAttr(ph.phrase)}</span>
                    <span class="phrase-def">${escapeAttr(ph.def)}</span>
                    <span class="phrase-prov">${escapeAttr(ph.prov)}</span>
                  </div>
                `).join('')}
              </div>
            </div>
          `;
        }

        // 3. 近义词 (Synonyms)
        let synonymsHtml = '';
        if (relData && relData.synonyms && relData.synonyms.length > 0) {
          synonymsHtml = `
            <div class="vocab-rel-block block-synonyms">
              <div class="vocab-rel-header synonyms">
                <span>🔄 考点近义词</span>
                <span style="font-size:0.85em;font-weight:normal;opacity:0.8">命题同义改写置换</span>
              </div>
              <div class="vocab-rel-pills">
                ${relData.synonyms.map(syn => `
                  <div class="vocab-rel-pill" title="${escapeAttr(syn.prov)}: ${escapeAttr(syn.def)}">
                    <span class="pill-word">${escapeAttr(syn.word)}</span>
                    <span class="pill-def">${escapeAttr(syn.def)}</span>
                    <span class="pill-prov">${escapeAttr(syn.prov)}</span>
                    <span class="pill-speak btn-speak-word" data-word="${escapeAttr(syn.word)}" title="朗读该近义词">🔊</span>
                  </div>
                `).join('')}
              </div>
            </div>
          `;
        }

        // 4. 反义词 (Antonyms)
        let antonymsHtml = '';
        if (relData && relData.antonyms && relData.antonyms.length > 0) {
          antonymsHtml = `
            <div class="vocab-rel-block block-antonyms">
              <div class="vocab-rel-header antonyms">
                <span>⚖️ 对立反义词</span>
                <span style="font-size:0.85em;font-weight:normal;opacity:0.8">正反论证态度对立</span>
              </div>
              <div class="vocab-rel-pills">
                ${relData.antonyms.map(ant => `
                  <div class="vocab-rel-pill" title="${escapeAttr(ant.prov)}: ${escapeAttr(ant.def)}">
                    <span class="pill-word">${escapeAttr(ant.word)}</span>
                    <span class="pill-def">${escapeAttr(ant.def)}</span>
                    <span class="pill-prov">${escapeAttr(ant.prov)}</span>
                    <span class="pill-speak btn-speak-word" data-word="${escapeAttr(ant.word)}" title="朗读该反义词">🔊</span>
                  </div>
                `).join('')}
              </div>
            </div>
          `;
        }

        // 5. 真题原句 (Exam Sentences)
        // 合并收藏时记录的原句与库中收录的权威原句
        const combinedSentences = [];
        const seenSentTexts = new Set();

        if (item.sentence && item.sentence.trim()) {
          seenSentTexts.add(item.sentence.trim().toLowerCase());
          combinedSentences.push({
            text: item.sentence.trim(),
            translation: '',
            prov: prov,
            year: item.year,
            textId: item.textId,
            sid: item.sid,
            pid: item.pid
          });
        }

        if (relData && relData.sentences && relData.sentences.length > 0) {
          relData.sentences.forEach(st => {
            const rawT = st.text.trim();
            if (!seenSentTexts.has(rawT.toLowerCase()) && combinedSentences.length < 3) {
              seenSentTexts.add(rawT.toLowerCase());
              combinedSentences.push(st);
            }
          });
        }

        let sentencesHtml = '';
        if (combinedSentences.length > 0) {
          sentencesHtml = `
            <div class="vocab-rel-block block-sentences">
              <div class="vocab-rel-header sentences">
                <span>📖 历年真题原句</span>
                <span style="font-size:0.85em;font-weight:normal;opacity:0.8">真实语境与定位剖析</span>
              </div>
              <div>
                ${combinedSentences.map(sent => {
                  const highlightedEn = highlightWord(sent.text, cleanWord);
                  const isLocatable = sent.year && sent.textId;
                  return `
                    <div class="vocab-rel-sentence-item">
                      <div class="vocab-rel-sentence-en">${highlightedEn}</div>
                      ${sent.translation ? `<div class="vocab-rel-sentence-zh">${escapeAttr(sent.translation)}</div>` : ''}
                      <div class="vocab-rel-sentence-footer">
                        <span class="vocab-rel-sentence-prov">📌 ${escapeAttr(sent.prov || `${sent.year} 年 · Text ${sent.textId}`)}</span>
                        ${isLocatable ? `
                          <button class="vocab-btn-locate-sent btn-jump-article"
                            data-year="${escapeAttr(sent.year)}"
                            data-text="${escapeAttr(sent.textId)}"
                            data-word="${escapeAttr(cleanWord)}"
                            data-sentence="${escapeAttr(sent.text)}"
                            data-sid="${sent.sid !== undefined && sent.sid !== null ? sent.sid : ''}"
                            data-pid="${sent.pid !== undefined && sent.pid !== null ? sent.pid : ''}"
                            title="一键跳转至真题文章精确定位本句">
                            📖 原文定位
                          </button>
                        ` : ''}
                      </div>
                    </div>
                  `;
                }).join('')}
              </div>
            </div>
          `;
        }

        // 主释义
        const mainDef = item.def || (window.KAOYAN_VOCAB_DICT && window.KAOYAN_VOCAB_DICT[cleanWord.toLowerCase()] && window.KAOYAN_VOCAB_DICT[cleanWord.toLowerCase()].def) || '真题重点考查词汇';

        html += `
          <div class="vocab-book-card" data-word="${escapeAttr(cleanWord)}">
            <div class="vocab-book-header">
              <span class="vocab-book-word">${escapeAttr(cleanWord)}</span>
              <div class="vocab-book-meta">
                <span style="font-size:0.9em;background:rgba(37,99,235,0.08);color:var(--primary);font-weight:700;padding:4px 10px;border-radius:6px">${escapeAttr(prov)}</span>
              </div>
            </div>
            <div class="vocab-book-def">${escapeAttr(mainDef)}</div>
            
            <div class="vocab-relation-subsections">
              ${lookalikesHtml}
              ${phrasesHtml}
              ${synonymsHtml}
              ${antonymsHtml}
              ${sentencesHtml}
            </div>

            <div class="vocab-book-actions">
              <button class="toolbar-btn btn-speak-word" data-word="${escapeAttr(cleanWord)}" style="padding:6px 14px;font-size:0.92em;font-weight:600" title="发音朗读">🔊 朗读</button>
              ${item.year ? `<button class="toolbar-btn btn-jump-article" data-year="${escapeAttr(item.year)}" data-text="${escapeAttr(item.textId)}" data-word="${escapeAttr(cleanWord)}" data-sentence="${escapeAttr(item.sentence || '')}" data-sid="${item.sid !== undefined && item.sid !== null ? item.sid : ''}" data-pid="${item.pid !== undefined && item.pid !== null ? item.pid : ''}" style="padding:6px 14px;font-size:0.92em;font-weight:600;color:var(--primary)" title="跳转到真题文章并精确定位原句">📖 跳转真题</button>` : ''}
              <button class="toolbar-btn btn-del-word" data-word="${escapeAttr(cleanWord)}" style="padding:6px 14px;font-size:0.92em;font-weight:600;color:#ef4444" title="移出生词本">🗑️ 移除</button>
            </div>
          </div>
        `;
      });
    }

    html += `</div>`;
    body.innerHTML = html;

    const searchInput = document.getElementById('vocabBookSearchInput');
    if (searchInput) {
      searchInput.oninput = () => {
        renderVocabBookModal(searchInput.value);
        const newInp = document.getElementById('vocabBookSearchInput');
        if (newInp) {
          newInp.focus();
          newInp.selectionStart = newInp.selectionEnd = newInp.value.length;
        }
      };
    }

    // Font size controls
    const fontBadge = document.getElementById('vocabBookFontBadge');
    const listEl = body.querySelector('.vocab-book-list');

    const updateFontSize = (newFs) => {
      fontSize = newFs;
      localStorage.setItem('kaoyan_vocab_book_font_size', String(fontSize));
      if (fontBadge) fontBadge.textContent = `${fontSize}px`;
      if (listEl) listEl.style.fontSize = `${fontSize}px`;
      body.style.setProperty('--vocab-book-fs', `${fontSize}px`);
    };

    const btnDec = document.getElementById('btnVocabBookFontDec');
    if (btnDec) {
      btnDec.onclick = () => {
        if (fontSize > 13) {
          updateFontSize(Math.max(13, Number((fontSize - 1.5).toFixed(1))));
        }
      };
    }
    const btnInc = document.getElementById('btnVocabBookFontInc');
    if (btnInc) {
      btnInc.onclick = () => {
        if (fontSize < 28) {
          updateFontSize(Math.min(28, Number((fontSize + 1.5).toFixed(1))));
        }
      };
    }
    const btnReset = document.getElementById('btnVocabBookFontReset');
    if (btnReset) {
      btnReset.onclick = () => {
        updateFontSize(17);
      };
    }

    // Module display filters
    const applyModuleClasses = () => {
      if (!listEl) return;
      listEl.classList.toggle('hide-sentences', !modulesState.sentences);
      listEl.classList.toggle('hide-lookalikes', !modulesState.lookalikes);
      listEl.classList.toggle('hide-phrases', !modulesState.phrases);
      listEl.classList.toggle('hide-synant', !modulesState.synAnt);
      localStorage.setItem('kaoyan_vocab_book_modules', JSON.stringify(modulesState));

      body.querySelectorAll('.vbf-module-pill').forEach(pill => {
        const m = pill.getAttribute('data-module');
        const isActive = Boolean(modulesState[m]);
        pill.classList.toggle('active', isActive);
        const icon = pill.querySelector('.vbf-check-icon');
        if (icon) icon.textContent = isActive ? '✔' : '➕';
      });
    };

    body.querySelectorAll('.vbf-module-pill').forEach(pill => {
      pill.onclick = () => {
        const m = pill.getAttribute('data-module');
        if (m) {
          modulesState[m] = !modulesState[m];
          applyModuleClasses();
        }
      };
    });

    const btnSentOnly = document.getElementById('btnVocabBookSentencesOnly');
    if (btnSentOnly) {
      btnSentOnly.onclick = () => {
        modulesState = { sentences: true, lookalikes: false, phrases: false, synAnt: false };
        applyModuleClasses();
        showToast('已切换：仅显示真题原句');
      };
    }

    const btnAllMods = document.getElementById('btnVocabBookSelectAllModules');
    if (btnAllMods) {
      btnAllMods.onclick = () => {
        modulesState = { sentences: true, lookalikes: true, phrases: true, synAnt: true };
        applyModuleClasses();
        showToast('已开启全部显示模块');
      };
    }

    const chkSentences = document.getElementById('chkOnlyWithSentences');
    if (chkSentences) {
      chkSentences.onchange = () => {
        localStorage.setItem('kaoyan_vocab_book_only_sentences', String(chkSentences.checked));
        renderVocabBookModal(searchInput ? searchInput.value : filterSearch);
      };
    }

    body.querySelectorAll('.btn-speak-word').forEach(btn => {
      btn.onclick = (e) => {
        e.stopPropagation();
        const w = btn.getAttribute('data-word');
        if (w && 'speechSynthesis' in window) {
          window.speechSynthesis.cancel();
          const utter = new SpeechSynthesisUtterance(w);
          utter.lang = 'en-US';
          window.speechSynthesis.speak(utter);
        }
      };
    });

    body.querySelectorAll('.btn-del-word').forEach(btn => {
      btn.onclick = () => {
        const w = btn.getAttribute('data-word');
        if (w) {
          window.StorageModule.removeWordFromBook(w);
          renderVocabBookModal(filterSearch);
        }
      };
    });

    body.querySelectorAll('.btn-jump-article').forEach(btn => {
      btn.onclick = () => {
        const y = btn.getAttribute('data-year');
        const t = btn.getAttribute('data-text');
        const word = btn.getAttribute('data-word') || '';
        const sentence = btn.getAttribute('data-sentence') || '';
        const sid = btn.getAttribute('data-sid');
        const pid = btn.getAttribute('data-pid');
        jumpToArticleSentence({ year: y, textId: t, word, sentence, sid, pid });
      };
    });
  }

  function showToast(msg) {
    let toast = document.getElementById('copyToast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'copyToast';
      toast.className = 'copy-toast';
      document.body.appendChild(toast);
    }
    toast.textContent = msg;
    toast.classList.add('show');
    clearTimeout(toast._timer);
    toast._timer = setTimeout(() => {
      toast.classList.remove('show');
    }, 2000);
  }
  window.showToast = showToast;

  let globalWordAudio = null;
  function speakWord(w) {
    if (!w) return;
    const cleanWord = String(w).trim().replace(/[^a-zA-Z\s\-']/g, '');
    if (!cleanWord) return;

    try {
      if (globalWordAudio) {
        try {
          globalWordAudio.pause();
          globalWordAudio.currentTime = 0;
        } catch (e) {}
        globalWordAudio = null;
      }
      // Natural human pronunciation from Youdao audio API (type=2 US)
      const audio = new Audio(`https://dict.youdao.com/dictvoice?audio=${encodeURIComponent(cleanWord)}&type=2`);
      globalWordAudio = audio;
      const playPromise = audio.play();
      if (playPromise !== undefined) {
        playPromise.catch(() => {
          if ('speechSynthesis' in window) {
            window.speechSynthesis.cancel();
            const utter = new SpeechSynthesisUtterance(cleanWord);
            utter.lang = 'en-US';
            window.speechSynthesis.speak(utter);
          }
        });
      }
      audio.onerror = () => {
        if ('speechSynthesis' in window) {
          window.speechSynthesis.cancel();
          const utter = new SpeechSynthesisUtterance(cleanWord);
          utter.lang = 'en-US';
          window.speechSynthesis.speak(utter);
        }
      };
    } catch (err) {
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(cleanWord);
        utter.lang = 'en-US';
        window.speechSynthesis.speak(utter);
      }
    }
  }
  window.speakWord = speakWord;

  function highlightSentenceOnLeftPanel(sid, targetWord) {
    if (sid === null || sid === undefined || sid === '') return;
    const sentEl = document.getElementById(`sent-${sid}`) || document.querySelector(`.exam-sent[data-sid="${sid}"]`);
    if (sentEl) {
      document.querySelectorAll('.exam-sent').forEach(el => el.classList.remove('locator-pulse'));
      document.querySelectorAll('.vocab-target-highlight').forEach(el => el.classList.remove('vocab-target-highlight'));
      void sentEl.offsetWidth; // Force reflow to re-trigger pulse
      sentEl.classList.add('locator-pulse');
      sentEl.scrollIntoView({ behavior: 'smooth', block: 'center' });

      if (targetWord) {
        const cleanTarget = targetWord.toLowerCase().trim().replace(/['’]s$/, '').replace(/^[“"']|[”"']$/g, '');
        const tokens = sentEl.querySelectorAll('.exam-word-token, .exam-vocab');
        let matchedToken = null;
        for (const tok of tokens) {
          const w = (tok.getAttribute('data-word') || tok.innerText || '').toLowerCase().trim();
          if (w === cleanTarget || w.startsWith(cleanTarget) || cleanTarget.startsWith(w)) {
            matchedToken = tok;
            break;
          }
        }
        if (matchedToken) {
          matchedToken.classList.add('vocab-target-highlight');
        }
      }

      if (window.innerWidth <= 900) {
        showToast('📖 已在试卷原文中定位对应原句');
      }
    }
  }
  window.highlightSentenceOnLeftPanel = highlightSentenceOnLeftPanel;

  // Sentence and Vocab Interactions
  function setupSentenceAndVocabInteractions() {
    const examPaper = document.getElementById('examPaper');
    const syntaxOverlay = document.getElementById('syntaxOverlay');
    const syntaxModal = document.getElementById('syntaxModal');
    const closeSyntaxBtn = document.getElementById('closeSyntaxBtn');
    const prevSyntaxBtn = document.getElementById('syntaxPrevSentBtn');
    const nextSyntaxBtn = document.getElementById('syntaxNextSentBtn');
    const vocabPopup = document.getElementById('vocabPopup');

    function closeSyntaxModal() {
      if (syntaxOverlay) syntaxOverlay.classList.remove('show');
      if (syntaxModal) syntaxModal.classList.remove('show');
      document.querySelectorAll('.exam-sent, .trans-sent').forEach(el => el.classList.remove('active-sent', 'highlight-focus'));
    }

    examPaper.addEventListener('click', e => {
      if (AppState.examType === 'en1') return;
      const connSpan = e.target.closest('.exam-connector');
      if (connSpan) {
        e.stopPropagation();
        const sentSpan = connSpan.closest('.exam-sent, .q-stem, .q-opt');
        const sentText = sentSpan ? sentSpan.innerText : '';
        const connWord = connSpan.getAttribute('data-connector') || connSpan.innerText;
        const targetSid = sentSpan ? (sentSpan.getAttribute('data-sid') || (sentSpan.dataset ? sentSpan.dataset.sid : null)) : null;
        const targetPid = sentSpan ? (sentSpan.getAttribute('data-pid') || (sentSpan.dataset ? sentSpan.dataset.pid : null)) : null;
        showVocabPopup(connWord, e.clientX, e.clientY, sentText, null, '', targetSid, targetPid);
        return;
      }

      const vocabSpan = e.target.closest('.exam-vocab');
      if (vocabSpan) {
        e.stopPropagation();
        const sentSpan = vocabSpan.closest('.exam-sent, .q-stem, .q-opt');
        const sentText = sentSpan ? sentSpan.innerText : '';
        const targetSid = sentSpan ? (sentSpan.getAttribute('data-sid') || (sentSpan.dataset ? sentSpan.dataset.sid : null)) : null;
        const targetPid = sentSpan ? (sentSpan.getAttribute('data-pid') || (sentSpan.dataset ? sentSpan.dataset.pid : null)) : null;
        showVocabPopup(vocabSpan.getAttribute('data-word'), e.clientX, e.clientY, sentText, null, '', targetSid, targetPid);
        return;
      }

      const wordTokenSpan = e.target.closest('.exam-word-token');
      if (wordTokenSpan) {
        e.stopPropagation();
        const parentContext = wordTokenSpan.closest('.q-stem, .q-opt, .exam-sent, .exam-para, .partb-heading-slot, .partb-exam-item-row, .directions-en-text');
        const sentText = parentContext ? parentContext.innerText : '';
        const word = wordTokenSpan.getAttribute('data-word') || wordTokenSpan.innerText;
        const sentSpan = wordTokenSpan.closest('.exam-sent');
        const targetSid = sentSpan ? (sentSpan.getAttribute('data-sid') || (sentSpan.dataset ? sentSpan.dataset.sid : null)) : null;
        const targetPid = sentSpan ? (sentSpan.getAttribute('data-pid') || (sentSpan.dataset ? sentSpan.dataset.pid : null)) : null;
        showVocabPopup(word, e.clientX, e.clientY, sentText, null, '', targetSid, targetPid);
        return;
      }

      const reviewJumpBtn = e.target.closest('.btn-jump-to-review-q');
      if (reviewJumpBtn) {
        e.stopPropagation();
        const qid = reviewJumpBtn.getAttribute('data-qid');
        if (qid) {
          jumpToReviewQuestion(qid);
        }
        return;
      }

      const transBtn = e.target.closest('.q-trans-btn');
      if (transBtn) {
        e.stopPropagation();
        const qid = transBtn.getAttribute('data-qid');
        const card = document.getElementById(`exam-q-${qid}`);
        if (card) {
          card.querySelectorAll('.stem-trans-inline, .opt-trans-inline').forEach(el => {
            el.classList.toggle('show');
          });
        }
        return;
      }

      const qNumBadge = e.target.closest('.q-num-badge');
      if (qNumBadge && AppState.textData) {
        e.stopPropagation();
        const card = qNumBadge.closest('.exam-question-card');
        const qid = card ? Number(card.getAttribute('data-qid')) : null;
        const qObj = (AppState.textData.questions || []).find(q => q.qid === qid);
        if (qObj) {
          showQuestionModal(qObj, AppState.textData);
        }
        return;
      }

      const sentSpan = e.target.closest('.exam-sent');
      if (sentSpan && AppState.textId !== 'part_b' && AppState.textData && Array.isArray(AppState.textData.sentences)) {
        e.stopPropagation();
        const rawSid = sentSpan.getAttribute('data-sid');
        const sid = Number(rawSid);
        const sentObj = AppState.textData.sentences.find(s => s.sid === sid || String(s.sid) === rawSid);
        if (sentObj) {
          document.querySelectorAll('.exam-sent, .trans-sent').forEach(el => el.classList.remove('active-sent', 'highlight-focus'));
          sentSpan.classList.add('active-sent');
          showSyntaxModal(sentObj, AppState.textData.sentences);
        }
      }
    });

    if (prevSyntaxBtn) {
      prevSyntaxBtn.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        navigateSyntaxSentence(-1);
      };
    }

    if (nextSyntaxBtn) {
      nextSyntaxBtn.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        navigateSyntaxSentence(1);
      };
    }

    if (closeSyntaxBtn) {
      closeSyntaxBtn.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        closeSyntaxModal();
      };
    }

    // Clicking directly on the syntax backdrop overlay closes it
    if (syntaxOverlay) {
      syntaxOverlay.onclick = (e) => {
        if (e.target === syntaxOverlay) {
          closeSyntaxModal();
        }
      };
    }

    examPaper.addEventListener('dblclick', () => {
      if (AppState.examType === 'en1') return;
      const selection = window.getSelection().toString().trim();
      if (selection && /^[a-zA-Z\s\-]+$/.test(selection) && selection.length < 30) {
        const range = window.getSelection().getRangeAt(0);
        const rect = range.getBoundingClientRect();
        showVocabPopup(selection, rect.left + rect.width / 2, rect.top, '');
      }
    });

    // Section 1: Interactive Vocabulary Matrix & Study Card Delegation
    const workspaceContent = document.getElementById('workspaceContent');
    if (workspaceContent) {
      workspaceContent.addEventListener('click', e => {
        if (AppState.examType === 'en1') return;
        // Review Mode Question Direct Jump Pill
        const qJumpBtn = e.target.closest('.btn-review-q-jump');
        if (qJumpBtn) {
          e.preventDefault();
          e.stopPropagation();
          const qid = qJumpBtn.getAttribute('data-qid');
          if (qid) {
            jumpToReviewQuestion(qid);
          }
          return;
        }

        // 0. Word token / vocab / connector click in workspace (Mock, Practice, Review)
        const wordToken = e.target.closest('.exam-word-token, .exam-vocab, .exam-connector');
        if (wordToken) {
          e.preventDefault();
          e.stopPropagation();
          const word = wordToken.getAttribute('data-word') || wordToken.getAttribute('data-connector') || wordToken.innerText;
          const parentContext = wordToken.closest('.mock-opt-item, .mock-q-card, .step-card, blockquote, h2, h3, p, .trans-sent-row, .matching-opt-choice, .matching-item-card, .matching-review-card, .partb-distractor-card');
          const sentText = parentContext ? parentContext.innerText : '';
          const sentSpan = wordToken.closest('.exam-sent, [data-sid]');
          const targetSid = sentSpan ? (sentSpan.getAttribute('data-sid') || (sentSpan.dataset ? sentSpan.dataset.sid : null)) : null;
          const targetPid = sentSpan ? (sentSpan.getAttribute('data-pid') || (sentSpan.dataset ? sentSpan.dataset.pid : null)) : null;
          showVocabPopup(word, e.clientX, e.clientY, sentText, null, '', targetSid, targetPid);
          return;
        }

        // 1. TTS pronunciation
        const ttsBtn = e.target.closest('.vocab-tts-btn');
        if (ttsBtn) {
          e.preventDefault();
          e.stopPropagation();
          const word = ttsBtn.getAttribute('data-word');
          speakWord(word);
          return;
        }

        // 2. Star/Bookmark toggle
        const starBtn = e.target.closest('.vocab-star-btn');
        if (starBtn) {
          e.preventDefault();
          e.stopPropagation();
          const word = starBtn.getAttribute('data-word');
          const def = starBtn.getAttribute('data-def') || '';
          const sent = starBtn.getAttribute('data-sentence') || '';
          const year = starBtn.getAttribute('data-year') || (AppState.year ? String(AppState.year) : '');
          const textId = starBtn.getAttribute('data-textid') || (AppState.textId ? String(AppState.textId) : '');
          const sid = starBtn.getAttribute('data-sid') || '';
          const pid = starBtn.getAttribute('data-pid') || '';
          if (window.StorageModule && window.StorageModule.toggleBookmark) {
            const res = window.StorageModule.toggleBookmark(word, def, sent, year, textId, sid, pid);
            const allStars = document.querySelectorAll(`.vocab-star-btn[data-word="${CSS.escape(word)}"]`);
            allStars.forEach(btn => {
              if (res.added) {
                btn.classList.add('bookmarked');
                btn.textContent = '★';
                btn.title = '★ 已在生词本';
              } else {
                btn.classList.remove('bookmarked');
                btn.textContent = '☆';
                btn.title = '☆ 收藏至生词本';
              }
            });
            showToast(res.added ? `⭐ 已加入生词本: ${word}` : `已移出生词本: ${word}`);
          }
          return;
        }

        // 3. Self-test Masking Toggle
        const maskBtn = e.target.closest('.vocab-mask-toggle');
        if (maskBtn) {
          e.preventDefault();
          e.stopPropagation();
          const wrap = maskBtn.closest('.vocab-matrix-wrap');
          if (wrap) {
            wrap.classList.toggle('mask-active');
            const isMasked = wrap.classList.contains('mask-active');
            if (window.StorageModule && window.StorageModule.setVocabMaskPreference) {
              window.StorageModule.setVocabMaskPreference(isMasked);
            }
            // Synchronize all matrix wraps on page
            document.querySelectorAll('.vocab-matrix-wrap').forEach(w => {
              w.classList.toggle('mask-active', isMasked);
              const mBtn = w.querySelector('.vocab-mask-toggle');
              if (mBtn) {
                const icon = mBtn.querySelector('.mask-icon');
                const label = mBtn.querySelector('.mask-label');
                if (icon) icon.textContent = isMasked ? '👁️' : '🙈';
                if (label) label.textContent = isMasked ? '退出自测模式' : '自测遮挡模式';
              }
            });
            showToast(isMasked ? '🙈 已开启自测遮挡并记忆偏好' : '👁️ 已退出自测遮挡模式并记忆偏好');
          }
          return;
        }

        // 4. Single Definition Click to Reveal/Mask in Self-test Mode
        const defBox = e.target.closest('.vocab-card-def');
        if (defBox) {
          const wrap = defBox.closest('.vocab-matrix-wrap');
          if (wrap && wrap.classList.contains('mask-active')) {
            defBox.classList.toggle('revealed');
          }
          return;
        }

        // 5. View Toggle (Card Grid vs Compact Table)
        const viewBtn = e.target.closest('.vocab-view-toggle button');
        if (viewBtn) {
          e.preventDefault();
          e.stopPropagation();
          const view = viewBtn.getAttribute('data-view') || 'grid';
          if (window.StorageModule && window.StorageModule.setVocabViewPreference) {
            window.StorageModule.setVocabViewPreference(view);
          }
          // Synchronize all matrix wraps on page
          document.querySelectorAll('.vocab-matrix-wrap').forEach(w => {
            w.querySelectorAll('.vocab-view-toggle button').forEach(b => {
              b.classList.toggle('active', b.getAttribute('data-view') === view);
            });
            const gridView = w.querySelector('.vocab-grid-view');
            const tableView = w.querySelector('.vocab-table-view');
            if (view === 'table') {
              if (gridView) gridView.style.display = 'none';
              if (tableView) tableView.style.display = 'block';
            } else {
              if (gridView) gridView.style.display = 'block';
              if (tableView) tableView.style.display = 'none';
            }
          });
          showToast(view === 'table' ? '📋 已切换为矩阵表格并记忆偏好' : '📇 已切换为卡片视图并记忆偏好');
          return;
        }

        // 6. Category Filter Tabs
        const filterPill = e.target.closest('.vocab-filter-pill');
        if (filterPill) {
          e.preventDefault();
          e.stopPropagation();
          const filter = filterPill.getAttribute('data-filter');
          const wrap = filterPill.closest('.vocab-matrix-wrap');
          if (wrap) {
            wrap.querySelectorAll('.vocab-filter-pill').forEach(p => p.classList.remove('active'));
            filterPill.classList.add('active');
            const cards = wrap.querySelectorAll('.vocab-card');
            const rows = wrap.querySelectorAll('.vocab-table-row');
            cards.forEach(c => {
              const cat = c.getAttribute('data-cat');
              c.style.display = (filter === 'all' || cat === filter) ? 'flex' : 'none';
            });
            rows.forEach(r => {
              const cat = r.getAttribute('data-cat');
              r.style.display = (filter === 'all' || cat === filter) ? '' : 'none';
            });
          }
          return;
        }

        // 7. Context Drawer Toggle & Left Panel Highlighting
        const ctxBtn = e.target.closest('.vocab-context-btn');
        if (ctxBtn) {
          e.preventDefault();
          e.stopPropagation();
          const drawer = ctxBtn.nextElementSibling;
          if (drawer) {
            const isHidden = drawer.style.display === 'none';
            drawer.style.display = isHidden ? 'block' : 'none';
          }
          const sid = ctxBtn.getAttribute('data-sid');
          if (sid !== null) highlightSentenceOnLeftPanel(sid);
          return;
        }

        const ctxJumpBtn = e.target.closest('.vocab-context-jump-btn');
        if (ctxJumpBtn) {
          e.preventDefault();
          e.stopPropagation();
          const sid = ctxJumpBtn.getAttribute('data-sid');
          highlightSentenceOnLeftPanel(sid);
          return;
        }

        const sourceLocateBtn = e.target.closest('.source-sent-locate-badge, .source-quote-box');
        if (sourceLocateBtn) {
          e.preventDefault();
          e.stopPropagation();
          const sid = sourceLocateBtn.getAttribute('data-sid');
          if (sid !== null && sid !== undefined && sid !== '') {
            highlightSentenceOnLeftPanel(Number(sid));
            showToast('📖 已在左侧原文定位该出处句子');
          }
          return;
        }
      });

      workspaceContent.addEventListener('dblclick', () => {
        const selection = window.getSelection().toString().trim();
        if (selection && /^[a-zA-Z\s\-]+$/.test(selection) && selection.length < 30) {
          const range = window.getSelection().getRangeAt(0);
          const rect = range.getBoundingClientRect();
          showVocabPopup(selection, rect.left + rect.width / 2, rect.top, '');
        }
      });
    }

    // Global click listener to close popups and modals when clicking outside
    document.addEventListener('click', e => {
      // 1. Close Vocabulary Popup if clicking outside
      if (vocabPopup && !vocabPopup.contains(e.target) && !e.target.closest('.exam-vocab') && !e.target.closest('.exam-connector') && !e.target.closest('.exam-word-token') && !e.target.closest('.en1-word-token') && !e.target.closest('.cloze-opt-lookup-btn') && !e.target.closest('.cloze-word-token')) {
        vocabPopup.classList.remove('show');
      }

      // 2. Close Modal Dialogs (Stats, Export, VocabBook) if clicking backdrop
      if (e.target.classList.contains('modal-overlay')) {
        e.target.classList.remove('show');
      }

      // 3. Close Syntax Breakdown Modal if clicking outside
      if (syntaxOverlay && syntaxOverlay.classList.contains('show')) {
        if (syntaxModal && !syntaxModal.contains(e.target) && !e.target.closest('.exam-sent') && !e.target.closest('.q-num-badge')) {
          closeSyntaxModal();
        }
      }
    });
  }

  function formatColoredChunks(slashedText) {
    if (window.renderColoredChunks) {
      return window.renderColoredChunks(slashedText);
    }
    if (!slashedText) return '';
    const chunks = slashedText.split(/\s*[/／]\s*/).filter(c => c && c.trim().length > 0);
    if (chunks.length === 0) return slashedText;
    return chunks.map((chunk, i) => {
      const colorIdx = i % 6;
      return `<span class="chunk-c${colorIdx}">${chunk.trim()}</span>`;
    }).join('<span class="chunk-slash"> / </span>');
  }

  let currentSyntaxSentence = null;
  let currentSyntaxList = [];

  function navigateSyntaxSentence(direction) {
    if (!currentSyntaxList || currentSyntaxList.length <= 1) return;
    const currIdx = currentSyntaxList.findIndex(s => s === currentSyntaxSentence || (s.sid !== undefined && currentSyntaxSentence && currentSyntaxSentence.sid !== undefined && String(s.sid) === String(currentSyntaxSentence.sid)));
    if (currIdx === -1) return;
    const targetIdx = currIdx + direction;
    if (targetIdx < 0 || targetIdx >= currentSyntaxList.length) return;
    const targetSent = currentSyntaxList[targetIdx];
    showSyntaxModal(targetSent, currentSyntaxList);
    syncActiveSentenceToDOM(targetSent);
  }

  function syncActiveSentenceToDOM(targetSent) {
    if (!targetSent) return;
    const sid = targetSent.sid;

    document.querySelectorAll('.exam-sent, .trans-sent').forEach(el => {
      el.classList.remove('active-sent', 'highlight-focus');
    });

    const leftSentEl = document.querySelector(`.exam-sent[data-sid="${sid}"]`) || document.getElementById(`trans-sent-${sid}`);
    if (leftSentEl) {
      leftSentEl.classList.add('active-sent');
      if (leftSentEl.classList.contains('trans-sent')) {
        leftSentEl.classList.add('highlight-focus');
      }
      leftSentEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }

    const transRow = document.getElementById(`trans-ws-sent-${sid}`);
    if (transRow) {
      document.querySelectorAll('.trans-sent-row').forEach(el => el.style.background = 'transparent');
      transRow.style.background = 'var(--accent-light, #eff6ff)';
      transRow.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      const compSection = document.getElementById('transComparisonSection');
      if (compSection) compSection.style.display = 'block';
    }
  }

  const TRANSLATION_CORE_VOCAB = {
    sustainability: { pos: 'n.', common: '可持续性；持续发展能力', context: '句中作主语，指生态环境与发展维度的“可持续性”' },
    sustainable: { pos: 'adj.', common: '可持续的', context: '句中作定语，指可持续的发展模式' },
    unsustainability: { pos: 'n.', common: '不可持续性；难以为继的状态', context: '指生活中失意迷茫、难以为继的痛苦状态' },
    popular: { pos: 'adj.', common: '流行的；受大众欢迎的', context: '句中作定语修饰 word，译为“流行词汇”' },
    concept: { pos: 'n.', common: '概念；观念；思想', context: '句中作从句主语，指“可持续性”这一概念' },
    personal: { pos: 'adj.', common: '个人的；独特的；私人的', context: '修饰 meaning，引申译为“特殊的个人意义”' },
    endured: { pos: 'v.', common: '忍受；经历；耐受', context: '现在分词完成时作主语，译为“经历过一段…痛苦时期”' },
    endure: { pos: 'v.', common: '忍受；经历', context: '经历；熬过' },
    painful: { pos: 'adj.', common: '痛苦的；艰难的', context: '修饰 period，译为“艰难痛苦的（岁月）”' },
    oriented: { pos: 'adj.', common: '以…为导向的；面向…的', context: '复合词 sustainability-oriented，译为“以可持续发展为导向的”' },
    expressed: { pos: 'v.', common: '表达；表现；显露', context: '被动语态 be expressed through，转主动译为“通过…体现出来”' },
    action: { pos: 'n.', common: '行动；行为', context: 'everyday action 译为“日常行动/每天的行动”' },
    choice: { pos: 'n.', common: '选择；抉择', context: '并列作介词宾语，译为“行动与选择”' },
    recalls: { pos: 'v.', common: '回忆；回想；召回', context: '主句谓语，后接动名词短语，译为“回忆起”' },
    confusing: { pos: 'adj.', common: '令人困惑的；迷茫的', context: '修饰 year，引申译为“迷茫的一年/迷茫岁月”' },
    boom: { pos: 'n./v.', common: '繁荣；暴涨；激增', context: 'the dot-com boom 译为“互联网热潮/兴盛”' },
    burst: { pos: 'n./v.', common: '爆炸；破灭；破裂', context: 'and burst 译为“泡沫破灭”' },
    desperate: { pos: 'adj.', common: '绝望的；极其渴望的（常考熟词僻义）', context: '形容词短语作状语表原因，译为“迫切渴望一份工作”' },
    agency: { pos: 'n.', common: '代理机构；中介；专门行政部门', context: '签约的博尔德代理机构' },
    move: { pos: 'n.', common: '移动；举措；决策（熟词僻义）', context: 'bad move 译为“糟糕的举措/错误的抉择”' },
    passion: { pos: 'n.', common: '激情；热情；酷爱', context: '表主语补足语，译为“热情所在/真正热爱的事”' },
    dilemma: { pos: 'n.', common: '两难境地；困境；窘境', context: '定语从句主语，指“在工作上的进退维谷/职业两难”' },
    predictably: { pos: 'adv.', common: '可预见地；不出所料地', context: '插入语，译为“正如预料的那样/不出所料”' },
    sales: { pos: 'n.', common: '销售量；销售额；销售业绩', context: 'lack of sales 译为“业绩惨淡/缺乏销售额”' },
    miserable: { pos: 'adj.', common: '痛苦的；可怜的；凄惨的', context: '形容词作表语，译为“痛苦不堪”' },
    anxiety: { pos: 'n.', common: '焦虑；忧虑；不安', context: 'so much anxiety that 结果状语从句，译为“极度焦虑”' },
    stare: { pos: 'v.', common: '凝视；盯着看', context: 'stare at the ceiling 形象译为“呆呆盯着天花板”' },
    ceiling: { pos: 'n.', common: '天花板；上限', context: '作介词宾语，指“凝视天花板”' },
    corner: { pos: 'idiom', common: 'turn the corner 迎来转机；走出困境（经典考研习语）', context: '比喻“情况好转/走出人生低谷”' },
    greenhouse: { pos: 'n.', common: '温室；花房', context: 'greenhouse gases 译为“温室气体”' },
    emission: { pos: 'n.', common: '排放；散发；排放物', context: '译为“（温室气体）排放量”' },
    equivalent: { pos: 'adj./n.', common: '等价的；相等的；等价物', context: 'be equivalent to 译为“相当于/与…相当”' },
    sector: { pos: 'n.', common: '部门；行业；领域', context: 'health sector 译为“卫生部门/医疗卫生行业”' },
    vulnerable: { pos: 'adj.', common: '脆弱的；易受攻击的；易受伤害的', context: 'be vulnerable to 译为“容易受到…的影响/极易受损”' },
    drain: { pos: 'n./v.', common: '排水；流失；消耗（熟词僻义）', context: 'brain drain 考研高频术语，译为“人才外流”' },
    wrong: { pos: 'v.', common: '不公正对待；委屈；冤枉（高频熟词僻义）', context: '及物动词，译为“受到不公正对待/受委屈”' },
    company: { pos: 'n.', common: '公司；剧团；演出团；陪伴（高频熟词僻义）', context: '2018年真题指“剧团/演出团”' },
    game: { pos: 'n.', common: '游戏；比赛；猎物；野味（高频熟词僻义）', context: '2010年真题指“猎物/野味”' },
    lay: { pos: 'adj.', common: '外行的；非专业的（高频熟词僻义）', context: '2019年真题指“外行的/非专业的读者”' }
  };

  function extractTranslationVocab(phrase) {
    if (!phrase) return [];
    const cleanWords = phrase.toLowerCase().replace(/[^a-z0-9\s-]/g, ' ').split(/\s+/).filter(w => w.length > 2);
    const seen = new Set();
    const result = [];

    for (const w of cleanWords) {
      const base = w.replace(/(ing|ed|es|s|tion|ly)$/, '');
      if (TRANSLATION_CORE_VOCAB[w] && !seen.has(w)) {
        seen.add(w);
        result.push({ word: w, ...TRANSLATION_CORE_VOCAB[w] });
      } else if (TRANSLATION_CORE_VOCAB[base] && !seen.has(base)) {
        seen.add(base);
        result.push({ word: w, ...TRANSLATION_CORE_VOCAB[base] });
      }
    }

    const stopwords = new Set(['about', 'after', 'again', 'against', 'almost', 'along', 'also', 'although', 'always', 'another', 'around', 'because', 'before', 'being', 'between', 'both', 'could', 'during', 'every', 'first', 'great', 'group', 'having', 'other', 'people', 'should', 'since', 'their', 'there', 'these', 'those', 'through', 'under', 'until', 'where', 'which', 'while', 'would']);
    for (const w of cleanWords) {
      if (result.length >= 3) break;
      if (w.length >= 5 && !seen.has(w) && !stopwords.has(w)) {
        seen.add(w);
        let pos = 'n./v.';
        if (w.endsWith('ly')) pos = 'adv.';
        else if (w.endsWith('ful') || w.endsWith('able') || w.endsWith('ive') || w.endsWith('al')) pos = 'adj.';
        else if (w.endsWith('tion') || w.endsWith('ment') || w.endsWith('ity') || w.endsWith('ness')) pos = 'n.';
        result.push({
          word: w,
          pos,
          common: '考研/四六级高频词汇',
          context: '在句中作为关键实词，需结合具体语境准确切分与转译'
        });
      }
    }

    return result;
  }

  function showSyntaxModal(sent, sentList) {
    const overlay = document.getElementById('syntaxOverlay');
    const modal = document.getElementById('syntaxModal');
    const content = document.getElementById('syntaxModalContent');
    if (!content || !sent) return;

    currentSyntaxSentence = sent;
    if (Array.isArray(sentList) && sentList.length > 0) {
      currentSyntaxList = sentList;
    } else if (typeof AppState !== 'undefined' && AppState.textData && Array.isArray(AppState.textData.sentences)) {
      currentSyntaxList = AppState.textData.sentences;
    } else if (!currentSyntaxList || currentSyntaxList.length === 0) {
      currentSyntaxList = [sent];
    }

    const currentIndex = currentSyntaxList.findIndex(s => s === sent || (s.sid !== undefined && sent.sid !== undefined && String(s.sid) === String(sent.sid)));
    const totalCount = currentSyntaxList.length;
    const hasMultiple = totalCount > 1 && currentIndex !== -1;
    const prevSent = hasMultiple && currentIndex > 0 ? currentSyntaxList[currentIndex - 1] : null;
    const nextSent = hasMultiple && currentIndex < totalCount - 1 ? currentSyntaxList[currentIndex + 1] : null;

    // Header buttons & indicator state
    const prevBtn = document.getElementById('syntaxPrevSentBtn');
    const nextBtn = document.getElementById('syntaxNextSentBtn');
    const navIndexEl = document.getElementById('syntaxSentNavIndex');

    if (navIndexEl) {
      if (hasMultiple) {
        navIndexEl.style.display = 'inline-block';
        navIndexEl.textContent = `第 ${currentIndex + 1} / ${totalCount} 句`;
      } else {
        navIndexEl.style.display = 'none';
      }
    }

    if (prevBtn) {
      prevBtn.disabled = !prevSent;
      prevBtn.style.opacity = prevSent ? '1' : '0.4';
      prevBtn.style.cursor = prevSent ? 'pointer' : 'not-allowed';
    }

    if (nextBtn) {
      nextBtn.disabled = !nextSent;
      nextBtn.style.opacity = nextSent ? '1' : '0.4';
      nextBtn.style.cursor = nextSent ? 'pointer' : 'not-allowed';
    }

    const titleEl = document.getElementById('syntaxModalTitle') || (modal ? modal.querySelector('.syntax-modal-header span') : null);
    if (titleEl) {
      if (sent.scoring_points && Array.isArray(sent.scoring_points) && sent.scoring_points.length > 0) {
        titleEl.textContent = '🔍 英译汉句子拆解与采分点剖析';
      } else {
        titleEl.textContent = '🔍 长难句结构化拆解与考点剖析';
      }
    }

    const enText = sent.text || sent.en || '';
    const cnText = sent.translation || sent.cn || '';

    // 5. Footer navigation buttons
    let footerNavHtml = '';
    if (hasMultiple) {
      footerNavHtml = `
        <div class="syntax-modal-footer-nav" style="display:flex;justify-content:space-between;align-items:center;margin-top:20px;padding-top:14px;border-top:1px dashed var(--border);flex-wrap:wrap;gap:10px">
          <button class="toolbar-btn btn-modal-footer-prev" ${!prevSent ? 'disabled style="opacity:0.4;cursor:not-allowed;padding:6px 14px"' : 'style="padding:6px 14px;cursor:pointer"'}>◀ 上一句</button>
          <span style="font-size:0.85em;color:var(--muted)">第 ${currentIndex + 1} / ${totalCount} 句（支持键盘 ← / → 方向键切换）</span>
          <button class="toolbar-btn btn-modal-footer-next" ${!nextSent ? 'disabled style="opacity:0.4;cursor:not-allowed;padding:6px 14px"' : 'style="padding:6px 14px;cursor:pointer"'}>下一句 ▶</button>
        </div>
      `;
    }

    const sentNumPrefix = sent.sid ? `<span class="badge" style="background:var(--mode-bg);color:var(--mode-color);margin-right:8px;font-size:0.85em;padding:2px 8px;border-radius:4px">第 ${sent.sid} 句</span>` : '';

    const isTransSent = sent.scoring_points && Array.isArray(sent.scoring_points) && sent.scoring_points.length > 0;
    if (isTransSent) {
      // Step 1: Slashed Chunks Display
      const rawChunks = sent.scoring_points.map(sp => (sp.phrase || '').replace(/\.{2,}|…/g, '').trim()).filter(Boolean);
      const slashedDisplayHtml = rawChunks.map((c, i) => `<span class="chunk-c${i % 6}">${c}</span>`).join('<span class="chunk-slash"> / </span>');

      // Step 2: Scoring Points Cards with (1) Vocab, (2) Translation Tips, (3) Translation
      const step2CardsHtml = sent.scoring_points.map((sp, idx) => {
        const cleanPhrase = (sp.phrase || '').replace(/\.{2,}|…/g, '').trim();
        const vocabList = (sp.vocab && Array.isArray(sp.vocab) && sp.vocab.length > 0)
          ? sp.vocab
          : extractTranslationVocab(cleanPhrase);

        const vocabHtml = vocabList.length > 0 ? `
          <div style="margin-top:8px;padding:8px 12px;background:var(--card-bg);border-radius:6px;border:1px solid var(--border)">
            <strong style="color:var(--accent);font-size:0.85em;display:block;margin-bottom:4px">📚 (1) 考研与四六级核心词汇辨析：</strong>
            <ul style="margin:0;padding-left:16px;font-size:0.86em;line-height:1.65;color:var(--ink)">
              ${vocabList.map(v => `<li><span class="badge" style="background:rgba(37,99,235,0.1);color:var(--accent);font-weight:700;padding:1px 5px">${v.word}</span> <span style="color:var(--muted)">[${v.pos}]</span> 常见释义：${v.common} ➔ <strong style="color:var(--ink)">【本句释义】：${v.context}</strong></li>`).join('')}
            </ul>
          </div>
        ` : '';

        let chunkTrans = sp.translation || sp.chunk_translation || '';
        if (!chunkTrans) {
          const matchQuote = sp.guide && sp.guide.match(/[‘'“"]([^‘'“”"]+)[’'”"]/);
          if (matchQuote && matchQuote[1]) {
            chunkTrans = matchQuote[1];
          }
        }

        return `
          <li style="margin-bottom:12px;padding:12px 14px;background:var(--surface);border-radius:8px;border:1px solid var(--border);line-height:1.6;list-style:none">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;flex-wrap:wrap">
              <div style="display:flex;align-items:center;gap:8px">
                <span class="badge" style="background:#0284c7;color:#fff;font-size:0.78em;padding:2px 8px;border-radius:4px;font-weight:700">意群 ${idx + 1} · ${sp.score !== undefined ? `${sp.score} 分` : '采分点'}</span>
                <strong style="color:var(--ink);font-size:0.98em">${cleanPhrase}</strong>
              </div>
            </div>
            ${vocabHtml}
            <div style="font-size:0.9em;color:var(--ink);margin-top:8px">
              🎯 <strong>(2) 翻译要点与考点：</strong>👉 <strong>翻译要领：</strong>${sp.guide || '注意语序调整与词义引申。'}
            </div>
            ${chunkTrans ? `
              <div style="font-size:0.9em;color:#0f766e;margin-top:6px;background:rgba(15,118,110,0.06);padding:6px 10px;border-radius:4px">
                ✍️ <strong>(3) 意群精准译文：</strong>“${chunkTrans}”
              </div>
            ` : ''}
          </li>
        `;
      }).join('');

      content.innerHTML = `
        <!-- Teacher Guidance Banner -->
        <div style="background:linear-gradient(135deg, rgba(37,99,235,0.08) 0%, rgba(15,118,110,0.08) 100%);padding:12px 16px;border-radius:8px;border-left:4px solid var(--accent);margin-bottom:14px">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px">
            <div style="display:flex;align-items:center;gap:6px">
              <span style="font-size:1.1em">🎓</span>
              <strong style="color:var(--ink);font-size:0.96em">资深名师考点精讲 · 考研英译汉核心三步法</strong>
            </div>
            <span class="badge" style="background:#0f766e;color:#fff;font-size:0.75em;padding:2px 8px;border-radius:4px">Section III · 采点给分制</span>
          </div>
          <div style="font-size:0.86em;color:var(--muted);margin-top:4px;line-height:1.6">
            💡 <strong>名师备考要领：</strong>考研英语二翻译一句话约 2 分，完全按意群采点给分。请严格遵循<strong>「Step 1 拆分 ➔ Step 2 翻译 ➔ Step 3 重组」</strong>三步走，拿满各步骤分！
          </div>
        </div>

        <!-- Original Sentence -->
        <div style="font-size:1.1em;font-family:var(--font-base);line-height:1.75;color:var(--ink);margin-bottom:14px;background:var(--surface);padding:12px 16px;border-radius:8px;border-left:4px solid var(--accent);border:1px solid var(--border)">
          ${sentNumPrefix}<strong>原句：</strong>${enText}
        </div>

        <!-- Step 1: 拆分 -->
        <div style="margin-bottom:14px;background:var(--card-bg);border:1px solid var(--border);border-radius:8px;padding:14px 16px">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;flex-wrap:wrap;gap:6px">
            <div style="display:flex;align-items:center;gap:8px">
              <span class="badge" style="background:#4f46e5;color:#fff;font-size:0.8em;padding:2px 8px;border-radius:4px">Step 1</span>
              <strong style="font-size:1em;color:var(--ink)">【Step 1: 拆分 · 主干识别与句法拆解】</strong>
            </div>
            <span style="font-size:0.82em;color:var(--accent);font-weight:600">🎯 理清主从与修饰 · 锁定采分点</span>
          </div>

          <div style="background:var(--surface);border:1px solid var(--border);border-radius:6px;padding:10px 12px;margin-bottom:10px">
            <div style="font-size:0.82em;color:var(--muted);margin-bottom:4px;font-weight:700">✂️ 意群断句切分标记：</div>
            <div class="chunk-group" style="font-size:0.95em;line-height:1.7">${slashedDisplayHtml}</div>
          </div>

          <div style="background:var(--surface);border:1px solid var(--border);border-radius:6px;padding:10px 12px;font-size:0.9em;color:var(--ink);line-height:1.6">
            <strong style="color:var(--mode-color)">【主干识别与句法拆解】</strong>
            <div style="margin-top:4px">${sent.grammar_breakdown || '主从复合句结构，考查主干抓取与修饰成分逻辑切分。'}</div>
          </div>
        </div>

        <!-- Step 2: 翻译 -->
        <div style="margin-bottom:14px;background:var(--card-bg);border:1px solid var(--border);border-radius:8px;padding:14px 16px">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;flex-wrap:wrap;gap:6px">
            <div style="display:flex;align-items:center;gap:8px">
              <span class="badge" style="background:#0284c7;color:#fff;font-size:0.8em;padding:2px 8px;border-radius:4px">Step 2</span>
              <strong style="font-size:1em;color:var(--ink)">【Step 2: 翻译】·【采分点拆解与评分要领】</strong>
            </div>
            <span style="font-size:0.82em;color:var(--success);font-weight:600">🎯 逐个意群深度精析</span>
          </div>
          <ul style="padding-left:0;margin:0;list-style:none">${step2CardsHtml}</ul>
        </div>

        <!-- Step 3: 重组 -->
        <div style="margin-bottom:14px;background:var(--card-bg);border:1px solid var(--border);border-radius:8px;padding:14px 16px">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;flex-wrap:wrap;gap:6px">
            <div style="display:flex;align-items:center;gap:8px">
              <span class="badge" style="background:#059669;color:#fff;font-size:0.8em;padding:2px 8px;border-radius:4px">Step 3</span>
              <strong style="font-size:1em;color:var(--ink)">【Step 3: 重组 · 满分参考译文与考点】</strong>
            </div>
            <span style="font-size:0.82em;color:#059669;font-weight:600">🎯 消除欧化机翻 · 呼吸自然</span>
          </div>

          <div style="background:rgba(15,118,110,0.06);padding:12px 14px;border-radius:6px;border-left:4px solid #0f766e;margin-bottom:10px">
            <p style="font-weight:700;color:#0f766e;margin:0 0 4px 0">【满分参考译文与考点】</p>
            <p style="font-size:1.05em;color:#0f766e;font-weight:600;margin:0;line-height:1.7">${cnText}</p>
          </div>

          ${sent.reassembly_notes ? `
            <div style="background:var(--surface);border:1px solid var(--border);border-radius:6px;padding:10px 12px;font-size:0.88em;color:var(--ink);line-height:1.75;margin-top:8px">
              🎯 <strong>组合重组要领：</strong>${sent.reassembly_notes}
            </div>
          ` : ''}
        </div>

        ${footerNavHtml}
      `;
    } else {
      // Branch B: Reading Comprehension sentence
      let chunksHtml = '';
      if (sent.slashed_text || sent.chunk_translation) {
        chunksHtml = `
          <div style="margin-bottom:14px;background:rgba(37,99,235,0.06);padding:12px 16px;border-radius:8px;border-left:4px solid var(--accent);font-family:var(--font-base)">
            <p style="font-weight:700;color:var(--accent);margin-bottom:6px;font-family:var(--font-base)">【意群断句与速译】</p>
            ${sent.slashed_text ? `<p class="chunk-group" style="margin-bottom:6px">${formatColoredChunks(sent.slashed_text)}</p>` : ''}
            ${sent.chunk_translation ? `<p class="chunk-group">${formatColoredChunks(sent.chunk_translation)}</p>` : ''}
          </div>
        `;
      }

      let syntaxHtml = '';
      if (sent.syntax && sent.syntax.breakdown && Array.isArray(sent.syntax.breakdown) && sent.syntax.breakdown.length > 0) {
        const breakdownTags = sent.syntax.breakdown.map(b => {
          let tagClass = 'tag-modifier';
          if (b.type.includes('主干')) tagClass = 'tag-backbone';
          if (b.type.includes('定语')) tagClass = 'tag-attributive';
          if (b.type.includes('状语')) tagClass = 'tag-adverbial';
          if (b.type.includes('名词')) tagClass = 'tag-noun';
          if (b.type.includes('逻辑') || b.type.includes('考点')) tagClass = 'tag-logic';
          if (b.type.includes('非谓语') || b.type.includes('特殊') || b.type.includes('同位语') || b.type.includes('修饰')) tagClass = 'tag-special';
          return `<li style="margin-bottom:8px;font-family:var(--font-base)"><span class="syntax-tag ${tagClass}">[${b.type}]</span> <strong style="font-family:var(--font-base);color:var(--ink)">${b.content}</strong> — <span style="font-family:var(--font-base)">${b.explanation}</span></li>`;
        }).join('');

        syntaxHtml = `
          <div style="margin-bottom:14px;background:var(--card-bg);padding:14px 16px;border-radius:8px;border:1px solid var(--border);font-family:var(--font-base)">
            <p style="font-weight:700;color:var(--mode-color);margin-bottom:10px;font-family:var(--font-base)">【主干识别与句法拆解】</p>
            <ul style="padding-left:16px;line-height:1.8;font-family:var(--font-base)">${breakdownTags}</ul>
          </div>
        `;
      } else if (sent.grammar_breakdown) {
        syntaxHtml = `
          <div style="margin-bottom:14px;background:var(--card-bg);padding:14px 16px;border-radius:8px;border:1px solid var(--border);font-family:var(--font-base)">
            <p style="font-weight:700;color:var(--mode-color);margin-bottom:8px;font-family:var(--font-base)">【主干识别与句法拆解】</p>
            <div style="line-height:1.8;font-size:0.98em;color:var(--ink);font-family:var(--font-base)">
              ${sent.grammar_breakdown}
            </div>
          </div>
        `;
      }

      let transHtml = '';
      if (cnText) {
        transHtml = `
          <div style="background:rgba(15,118,110,0.06);padding:12px 16px;border-radius:8px;border-left:4px solid #0f766e;font-family:var(--font-base)">
            <p style="font-weight:700;color:#0f766e;margin-bottom:6px;font-family:var(--font-base)">【满分参考译文与考点】</p>
            <p style="font-size:1.05em;color:#0f766e;font-weight:600;font-family:var(--font-base);line-height:1.7">${cnText}</p>
          </div>
        `;
      }

      content.innerHTML = `
        <div style="font-size:1.15em;font-family:var(--font-base);line-height:1.7;color:var(--ink);margin-bottom:14px">
          ${sentNumPrefix}<strong>原句：</strong>${enText}
        </div>
        ${chunksHtml}
        ${syntaxHtml}
        ${transHtml}
        ${footerNavHtml}
      `;
    }

    // Bind footer nav clicks
    const footerPrev = content.querySelector('.btn-modal-footer-prev');
    if (footerPrev && prevSent) {
      footerPrev.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        navigateSyntaxSentence(-1);
      };
    }
    const footerNext = content.querySelector('.btn-modal-footer-next');
    if (footerNext && nextSent) {
      footerNext.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        navigateSyntaxSentence(1);
      };
    }

    content.scrollTop = 0;

    if (overlay) overlay.classList.add('show');
    if (modal) modal.classList.add('show');
  }

  window.showSyntaxModal = showSyntaxModal;
  window.navigateSyntaxSentence = navigateSyntaxSentence;
  window.syncActiveSentenceToDOM = syncActiveSentenceToDOM;

  function showQuestionModal(q, textData) {
    const overlay = document.getElementById('syntaxOverlay');
    const modal = document.getElementById('syntaxModal');
    const content = document.getElementById('syntaxModalContent');
    if (!content || !q) return;

    const allVocab = textData.paragraphs ? textData.paragraphs.flatMap(p => p.vocabulary || []) : [];
    const formatText = (window.ReviewContent && window.ReviewContent.formatQuestionText) || (t => t);
    const formattedStem = formatText(q.stem, allVocab);

    const optionsHtml = (q.options || []).map(opt => {
      const formattedOpt = formatText(opt.text, allVocab);
      const isC = opt.is_correct;
      const badgeClass = isC ? 'correct-badge' : 'trap-badge';
      const badgeLabel = isC ? '★ 标准正解' : (opt.trap_type ? `干扰项 (${opt.trap_type})` : '干扰项');
      return `
        <div style="margin-bottom:10px;padding:10px 14px;background:var(--card-bg);border-radius:6px;border:1px solid var(--border)">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:4px;gap:8px">
            <span style="font-weight:700;color:var(--mode-color)">[${opt.key}] ${formattedOpt}</span>
            <span class="${badgeClass}" style="font-size:0.78em;flex-shrink:0">${badgeLabel}</span>
          </div>
          <div style="font-size:0.9em;color:#0f766e;font-weight:600">${opt.text_cn || ''}</div>
        </div>
      `;
    }).join('');

    content.innerHTML = `
      <div style="font-size:1.1em;font-family:var(--font-base);line-height:1.7;color:var(--ink);margin-bottom:14px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px">
        <div>
          <span class="badge" style="background:var(--mode-bg);color:var(--mode-color);margin-right:6px">第 ${q.qid} 题 · ${q.type}</span>
          <strong>${formattedStem}</strong>
        </div>
        <button type="button" class="btn-review-q-jump" data-qid="${q.qid}" style="padding:4px 12px;font-size:0.82em" onclick="if(window.jumpToReviewQuestion){window.jumpToReviewQuestion(${q.qid});}const o=document.getElementById('syntaxOverlay');if(o)o.classList.remove('show');const m=document.getElementById('syntaxModal');if(m)m.classList.remove('show');">🎯 直达本题复盘</button>
      </div>
      <div style="margin-bottom:14px;background:rgba(15,118,110,0.06);padding:12px 16px;border-radius:8px;border-left:4px solid #0f766e;font-family:var(--font-base)">
        <p style="font-weight:700;color:#0f766e;margin-bottom:6px;font-family:var(--font-base)">【题干精析汉译】</p>
        <p style="font-size:1.02em;color:#0f766e;font-weight:600;line-height:1.6">${q.stem_cn || ''}</p>
      </div>
      <div style="margin-bottom:14px;background:var(--surface);padding:12px 16px;border-radius:8px;border:1px solid var(--border);font-family:var(--font-base)">
        <p style="font-weight:700;color:var(--mode-color);margin-bottom:10px;font-family:var(--font-base)">【四个选项中英双语逐项对照】</p>
        ${optionsHtml}
      </div>
      <div style="background:rgba(245, 158, 11, 0.08);padding:12px 16px;border-radius:8px;border-left:4px solid #f59e0b;font-family:var(--font-base)">
        <p style="font-weight:700;color:#b45309;margin-bottom:6px;font-family:var(--font-base)">【原文核心定位证据出处 (第 ${q.locate_pid + 1} 段)】</p>
        <p style="font-size:0.96em;line-height:1.6;margin-bottom:6px"><strong>定位原句：</strong>${q.locate_sentence || ''}</p>
        <p style="font-size:0.92em;color:var(--muted);line-height:1.5"><strong>定位译文：</strong>${q.locate_sentence_cn || ''}</p>
      </div>
    `;

    if (overlay) overlay.classList.add('show');
    if (modal) modal.classList.add('show');
  }

  function jumpToReviewQuestion(qid) {
    if (!qid || !AppState.textData) return;
    const targetQidStr = String(qid);

    // If currently not in review mode or in review mode 2, switch to review mode 1 seamlessly
    if (AppState.mode !== 'review' || AppState.reviewSubmode !== 'mode1') {
      AppState.mode = 'review';
      AppState.reviewSubmode = 'mode1';
      try { localStorage.setItem('kaoyan_review_submode', 'mode1'); } catch(e) {}
      const reviewBtn = document.getElementById('reviewModeBtn');
      const practiceBtn = document.getElementById('practiceModeBtn');
      const vocabBtn = document.getElementById('vocabModeBtn');
      const r1Btn = document.getElementById('reviewMode1Btn');
      const r2Btn = document.getElementById('reviewMode2Btn');
      if (reviewBtn) reviewBtn.classList.add('active');
      if (practiceBtn) practiceBtn.classList.remove('active');
      if (vocabBtn) vocabBtn.classList.remove('active');
      if (r1Btn) r1Btn.classList.add('active');
      if (r2Btn) r2Btn.classList.remove('active');
      const yuqueContainer = document.getElementById('yuqueContainer');
      const mainLayout = document.getElementById('mainLayout');
      hideYuqueAndWritingB(yuqueContainer);
      if (writing) {
        writing.inert = true;
        writing.style.display = 'none';
      }
      if (mainLayout) mainLayout.style.display = '';
      window.ReaderModule.renderExamPaper(AppState.textData, 'examPaper');
      AppState.steps = window.QuizModule.buildReviewSteps(AppState.textData);
      updateJumpDropdown();
    }

    // On mobile devices, automatically switch layout view to the right panel (研读工作台)
    if (window.innerWidth <= 900) {
      const mainLayout = document.getElementById('mainLayout');
      const tabLeftBtn = document.getElementById('tabLeftBtn');
      const tabRightBtn = document.getElementById('tabRightBtn');
      if (mainLayout && tabRightBtn && tabLeftBtn) {
        mainLayout.className = 'layout show-right';
        tabRightBtn.classList.add('active');
        tabLeftBtn.classList.remove('active');
      }
    }

    if (AppState.isFullMode) {
      // In Full Mode: smoothly scroll to the question card
      const targetCard = document.getElementById(`review-q-card-${targetQidStr}`) || document.querySelector(`[data-review-qid="${targetQidStr}"]`);
      if (targetCard) {
        targetCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
        targetCard.classList.remove('highlight-focus');
        void targetCard.offsetWidth; // trigger CSS reflow
        targetCard.classList.add('highlight-focus');
        setTimeout(() => targetCard.classList.remove('highlight-focus'), 2500);
      }
      // Synchronize active state of buttons in sticky nav
      document.querySelectorAll('.btn-review-q-jump').forEach(btn => {
        btn.classList.toggle('active', btn.getAttribute('data-qid') === targetQidStr);
      });
      // Synchronize left panel question & sentence highlight
      window.ReaderModule.highlight({ section: 3, qid: targetQidStr });
      const qObj = (AppState.textData.questions || []).find(q => String(q.qid) === targetQidStr);
      if (qObj) {
        let qSid = null;
        if (window.findSentenceInText && AppState.textData) {
          const match = window.findSentenceInText(AppState.textData, qObj.locate_sentence);
          if (match && typeof match.sid === 'number') qSid = match.sid;
        }
        window.ReaderModule.highlightLocatorSentence(qSid, qObj.locate_pid);
      }
      showToast(`🎯 已直达第 ${targetQidStr} 题命题复盘`);
      return;
    }

    // In Step-by-Step Mode: find Question Overview step in Section 3
    let targetIndex = AppState.steps.findIndex(st => 
      st.section === 3 && String(st.meta?.qid) === targetQidStr && st.meta?.form === 'overview'
    );
    if (targetIndex === -1) {
      targetIndex = AppState.steps.findIndex(st => 
        st.section === 3 && String(st.meta?.qid) === targetQidStr
      );
    }

    if (targetIndex !== -1) {
      AppState.stepIndex = targetIndex;
      renderCurrentStep({ forceTop: true });
      updateUIControls();
      saveState();
      showToast(`🎯 已跳转至第 ${targetQidStr} 题命题复盘`);
    }
  }
  window.jumpToReviewQuestion = jumpToReviewQuestion;

  function getWordInfo(word, sentenceContext) {
    if (!word) return null;
    const dict = window.KAOYAN_VOCAB_DICT || {};
    const wClean = word.toLowerCase().trim().replace(/’/g, "'");
    const baseClean = wClean.replace(/'s$/, '').replace(/^[“"']|[”"']$/g, '');

    // Context-sensitive grammatical overrides for easily confused inflected forms (e.g. means -> mean 3rd-person singular)
    if (baseClean === 'means') {
      const sContext = sentenceContext ? String(sentenceContext).toLowerCase() : '';
      const isNounMeans = sContext && (
        /\b(by\s+means\s+of|as\s+a\s+means\s+to|via\s+\w+\s+means|financial\s+means|ways\s+and\s+means)\b/i.test(sContext)
      );
      if (!isNounMeans) {
        return {
          pos: 'v.',
          def: 'v. 意味着；意指；打算（动词 mean 的第三人称单数形式）',
          full: '动词 mean 的第三人称单数形式：意味着；意指；打算',
          baseForm: 'mean',
          grammarNote: '动词 mean 的第三人称单数形式，本句意为“意味着”，作谓语动词'
        };
      }
    }

    // 1. Direct match
    if (dict[baseClean]) return { ...dict[baseClean] };
    if (dict[wClean]) return { ...dict[wClean] };

    // 2. Normalization: strip punctuation
    const stripped = baseClean.replace(/[^a-zA-Z]/g, '');
    if (stripped && dict[stripped]) return { ...dict[stripped] };

    // 3. Morphological lemmatization candidates
    const candidates = [];
    if (baseClean.endsWith('ies') && baseClean.length > 4) candidates.push(baseClean.slice(0, -3) + 'y');
    if (baseClean.endsWith('ves') && baseClean.length > 4) {
      candidates.push(baseClean.slice(0, -3) + 'f');
      candidates.push(baseClean.slice(0, -3) + 'fe');
    }
    if (baseClean.endsWith('es') && baseClean.length > 3) {
      candidates.push(baseClean.slice(0, -2));
      candidates.push(baseClean.slice(0, -1));
    }
    if (baseClean.endsWith('s') && baseClean.length > 2) candidates.push(baseClean.slice(0, -1));

    if (baseClean.endsWith('ied') && baseClean.length > 4) candidates.push(baseClean.slice(0, -3) + 'y');
    if (baseClean.endsWith('ed') && baseClean.length > 3) {
      candidates.push(baseClean.slice(0, -2));
      candidates.push(baseClean.slice(0, -1));
      if (baseClean.length > 4 && baseClean[baseClean.length - 3] === baseClean[baseClean.length - 4]) {
        candidates.push(baseClean.slice(0, -3));
      }
    }

    if (baseClean.endsWith('ing') && baseClean.length > 4) {
      candidates.push(baseClean.slice(0, -3));
      candidates.push(baseClean.slice(0, -3) + 'e');
      if (baseClean.length > 5 && baseClean[baseClean.length - 4] === baseClean[baseClean.length - 5]) {
        candidates.push(baseClean.slice(0, -4));
      }
    }

    if (baseClean.endsWith('ly') && baseClean.length > 3) {
      candidates.push(baseClean.slice(0, -2));
      if (baseClean.endsWith('ily') && baseClean.length > 4) candidates.push(baseClean.slice(0, -3) + 'y');
      if (baseClean.endsWith('ally') && baseClean.length > 5) candidates.push(baseClean.slice(0, -4));
    }

    if (baseClean.endsWith('er') && baseClean.length > 3) {
      candidates.push(baseClean.slice(0, -2));
      candidates.push(baseClean.slice(0, -1));
      if (baseClean.endsWith('ier') && baseClean.length > 4) candidates.push(baseClean.slice(0, -3) + 'y');
    }

    if (baseClean.endsWith('est') && baseClean.length > 4) {
      candidates.push(baseClean.slice(0, -3));
      candidates.push(baseClean.slice(0, -2));
      if (baseClean.endsWith('iest') && baseClean.length > 5) candidates.push(baseClean.slice(0, -4) + 'y');
    }

    const IRREGULAR_LEMMAS = {
      bought:'buy', brought:'bring', built:'build', caught:'catch', chose:'choose', chosen:'choose',
      came:'come', dealt:'deal', dug:'dig', drew:'draw', drawn:'draw', dreamt:'dream',
      drank:'drink', drunk:'drink', drove:'drive', driven:'drive', ate:'eat', eaten:'eat',
      fell:'fall', fallen:'fall', fed:'feed', felt:'feel', fought:'fight', found:'find',
      fled:'flee', flew:'fly', flown:'fly', forgot:'forget', forgotten:'forget', forgave:'forgive',
      forgiven:'forgive', froze:'freeze', frozen:'freeze', got:'get', gotten:'get', gave:'give',
      given:'give', went:'go', gone:'go', grew:'grow', grown:'grow', hung:'hang',
      heard:'hear', held:'hold', hurt:'hurt', kept:'keep', knew:'know', known:'know',
      laid:'lay', led:'lead', left:'leave', lent:'lend', lost:'lose',
      made:'make', meant:'mean', met:'meet', paid:'pay', ran:'run',
      risen:'rise', rose:'rise', said:'say', saw:'see', seen:'see', sold:'sell',
      sent:'send', shook:'shake', shaken:'shake', shot:'shoot', showed:'show',
      shown:'show', sang:'sing', sung:'sing', sat:'sit', slept:'sleep',
      spoke:'speak', spoken:'speak', spent:'spend', stood:'stand', stole:'steal', stolen:'steal',
      struck:'strike', stuck:'stick', swore:'swear', sworn:'swear', swept:'sweep', swam:'swim',
      took:'take', taken:'take', taught:'teach', tore:'tear', torn:'tear', told:'tell',
      thought:'think', threw:'throw', thrown:'throw', understood:'understand', woke:'wake', woken:'wake',
      wore:'wear', worn:'wear', won:'win', wrote:'write', written:'write',
      better:'good', best:'good', worse:'bad', worst:'bad', further:'far', farthest:'far',
      children:'child', men:'man', women:'woman', people:'person', feet:'foot', teeth:'tooth', mice:'mouse'
    };
    if (IRREGULAR_LEMMAS[baseClean]) candidates.push(IRREGULAR_LEMMAS[baseClean]);
    if (baseClean.includes('our')) candidates.push(baseClean.replace(/our/g, 'or'));
    if (baseClean.includes('ise')) candidates.push(baseClean.replace(/ise/g, 'ize'));
    if (baseClean.includes('is')) candidates.push(baseClean.replace(/is(e|ed|ing|es|ation)/g, 'iz$1'));
    if (baseClean.endsWith('re') && baseClean.length > 3) candidates.push(baseClean.slice(0, -2) + 'er');
    if (baseClean.endsWith('lled')) candidates.push(baseClean.slice(0, -3) + 'ed');
    if (baseClean.endsWith('lling')) candidates.push(baseClean.slice(0, -4) + 'ing');
    for (const c of candidates) {
      if (dict[c]) return { ...dict[c] };
    }

    return null;
  }

  function showVocabPopup(word, clientX, clientY, sentenceContext, customDefParam, extraActionHtml, targetSid, targetPid) {
    const popup = document.getElementById('vocabPopup');
    if (!popup) return;

    const wClean = word.toLowerCase().trim();
    const baseClean = wClean.replace(/['’]s$/, '').replace(/^[“"']|[”"']$/g, '');

    let customDef = customDefParam || null;
    let customPos = '';
    if (!customDef && AppState.textData && AppState.textData.paragraphs) {
      for (const p of AppState.textData.paragraphs) {
        if (p.vocabulary) {
          const match = p.vocabulary.find(v => v.word && (v.word.toLowerCase().trim() === wClean || v.word.toLowerCase().trim() === baseClean));
          if (match && match.definition) {
            customDef = match.definition;
            customPos = match.pos || '';
            break;
          }
        }
      }
    }

    const wordInfo = getWordInfo(word, sentenceContext);
    const info = wordInfo ? { ...wordInfo } : {
      pos: customPos || "词汇",
      def: customDef || `${word}（真题重点考查词汇）`,
      full: "真题语境重点词汇"
    };

    if (customDef) {
      info.def = customDef;
      if (customPos) info.pos = customPos;
    }

    // Check if this word/phrase is in our discourse logical connector signpost library
    const signpost = LOGIC_SIGNPOST_DICT[baseClean] || LOGIC_SIGNPOST_DICT[baseClean.replace(/s$|ed$|ing$/, '')];
    let signpostHtml = '';
    if (signpost) {
      signpostHtml = `
        <div class="logic-signpost-card">
          <div class="signpost-header">
            <span class="signpost-badge">🧭 考研语篇与解题风向标</span>
            <span class="signpost-category">${signpost.category}</span>
          </div>
          <div class="signpost-focus">${signpost.focus}</div>
          <div class="signpost-strategy">${signpost.strategy}</div>
        </div>
      `;
    }

    const grammarNoteHtml = info.grammarNote ? `
      <div class="vocab-grammar-note" style="margin:4px 0 6px 0;padding:4px 8px;background:rgba(37,99,235,0.08);border-left:3px solid var(--accent);border-radius:4px;font-size:0.83em;color:var(--ink);line-height:1.45">
        💡 <strong>考点提示：</strong>${info.grammarNote}
      </div>
    ` : '';

    const matchedPhrases = findMatchedPhrasesInSentence(word, sentenceContext);
    const phraseMatchHtml = matchedPhrases.length > 0 ? `
      <div class="vocab-phrase-card">
        <div class="vocab-phrase-badge">句中词组搭配</div>
        ${matchedPhrases.map(mp => `
          <div class="vocab-phrase-row">
            <span class="vocab-phrase-en">${mp.phrase}</span>
            <span class="vocab-phrase-zh">${mp.def}</span>
          </div>
        `).join('')}
      </div>
    ` : '';

    const isBookmarked = window.StorageModule.isBookmarked(wClean);

    popup.innerHTML = `
      <div class="vocab-header">
        <div style="display:flex;align-items:center;gap:6px">
          <span class="vocab-word">${word}</span>
          <button id="popupTtsBtn" class="vocab-icon-btn" title="🔊 朗读发音" style="font-size:0.95em;padding:2px 4px">🔊</button>
        </div>
        <span class="vocab-pos">${info.pos}</span>
      </div>
      ${signpostHtml}
      ${phraseMatchHtml}
      ${grammarNoteHtml}
      <div class="vocab-def">${info.def}</div>
      <div class="vocab-actions" style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
        <button id="bookmarkBtn" class="toolbar-btn ${isBookmarked ? 'active' : ''}">${isBookmarked ? '★ 已在生词本' : '☆ 收藏生词'}</button>
        ${extraActionHtml || ''}
        <button id="closeVocabBtn" class="toolbar-btn" style="padding:2px 8px;margin-left:auto">✕</button>
      </div>
    `;

    const posX = Math.min(Math.max(16, (clientX || window.innerWidth / 2) - 160), window.innerWidth - 340);
    const popupHeight = (signpost ? 220 : 170) + (matchedPhrases.length > 0 ? 64 : 0);
    let posY = (clientY || window.innerHeight / 2) + 15;
    if (posY + popupHeight > window.innerHeight) {
      posY = Math.max(16, (clientY || window.innerHeight / 2) - popupHeight - 10);
    }
    popup.style.left = `${posX}px`;
    popup.style.top = `${posY}px`;
    popup.classList.add('show');

    const popupTtsBtn = document.getElementById('popupTtsBtn');
    if (popupTtsBtn) popupTtsBtn.onclick = () => speakWord(word);

    document.getElementById('closeVocabBtn').onclick = () => popup.classList.remove('show');
    document.getElementById('bookmarkBtn').onclick = () => {
      const res = window.StorageModule.toggleBookmark(word, info.def, sentenceContext, AppState.year, AppState.textId, targetSid, targetPid);
      const bBtn = document.getElementById('bookmarkBtn');
      if (bBtn) {
        bBtn.textContent = res.added ? '★ 已在生词本' : '☆ 收藏生词';
        bBtn.classList.toggle('active', res.added);
      }
      showToast(res.added ? `⭐ 已加入生词本: ${word}` : `已移出生词本: ${word}`);
    };
  }
  window.showVocabPopup = showVocabPopup;

  // --- Sentence Phrase Collocation Matcher ---
  let cachedPhraseIndex = null;
  let cachedPhraseCount = -1;

  const PHRASE_VERB_FORMS = {
    bring: 'bring|brings|bringing|brought',
    take: 'take|takes|taking|took|taken',
    make: 'make|makes|making|made',
    go: 'go|goes|going|went|gone',
    put: 'put|puts|putting',
    set: 'set|sets|setting',
    give: 'give|gives|giving|gave|given',
    come: 'come|comes|coming|came',
    run: 'run|runs|running|ran',
    keep: 'keep|keeps|keeping|kept',
    hold: 'hold|holds|holding|held',
    draw: 'draw|draws|drawing|drew|drawn',
    fall: 'fall|falls|falling|fell|fallen',
    lead: 'lead|leads|leading|led',
    get: 'get|gets|getting|got|gotten',
    lose: 'lose|loses|losing|lost',
    pay: 'pay|pays|paying|paid',
    send: 'send|sends|sending|sent',
    stand: 'stand|stands|standing|stood',
    find: 'find|finds|finding|found',
    break: 'break|breaks|breaking|broke|broken',
    mean: 'mean|means|meaning|meant',
    cut: 'cut|cuts|cutting',
    seek: 'seek|seeks|seeking|sought',
    speak: 'speak|speaks|speaking|spoke|spoken',
    grow: 'grow|grows|growing|grew|grown',
    rise: 'rise|rises|rising|rose|risen',
    show: 'show|shows|showing|showed|shown',
    sit: 'sit|sits|sitting|sat',
    leave: 'leave|leaves|leaving|left',
    feel: 'feel|feels|feeling|felt',
    think: 'think|thinks|thinking|thought',
    have: 'have|has|having|had',
    be: 'be|am|is|are|was|were|been|being',
    do: 'do|does|did|done|doing'
  };

  const PHRASE_IRREGULAR_BASE = {};
  Object.keys(PHRASE_VERB_FORMS).forEach(base => {
    PHRASE_VERB_FORMS[base].split('|').forEach(form => { PHRASE_IRREGULAR_BASE[form] = base; });
  });

  function expandPhraseWordForms(tok) {
    const clean = tok.toLowerCase().replace(/[^a-z']/g, '');
    if (!clean) return [];
    const forms = new Set([clean]);
    if (PHRASE_IRREGULAR_BASE[clean]) forms.add(PHRASE_IRREGULAR_BASE[clean]);
    if (clean.endsWith('ies') && clean.length > 4) forms.add(clean.slice(0, -3) + 'y');
    if (clean.endsWith('es') && clean.length > 3) forms.add(clean.slice(0, -2));
    if (clean.endsWith('s') && clean.length > 2) forms.add(clean.slice(0, -1));
    if (clean.endsWith('ed') && clean.length > 4) {
      const stem = clean.slice(0, -2);
      forms.add(stem);
      forms.add(clean.slice(0, -1));
      if (stem.endsWith('i')) forms.add(stem.slice(0, -1) + 'y');
      if (stem.length >= 3 && stem[stem.length - 1] === stem[stem.length - 2]) {
        forms.add(stem.slice(0, -1));
      }
    }
    if (clean.endsWith('ing') && clean.length > 5) {
      const stem = clean.slice(0, -3);
      forms.add(stem);
      forms.add(stem + 'e');
      if (stem.length >= 3 && stem[stem.length - 1] === stem[stem.length - 2]) {
        forms.add(stem.slice(0, -1));
      }
    }
    return Array.from(forms);
  }

  const NON_INFLECT_PHRASE_TOKENS = new Set([
    'from', 'into', 'onto', 'upon', 'with', 'within', 'without', 'about', 'above',
    'after', 'against', 'along', 'among', 'around', 'before', 'behind', 'below',
    'beneath', 'beside', 'between', 'beyond', 'during', 'except', 'inside', 'outside',
    'since', 'through', 'toward', 'towards', 'under', 'until', 'than', 'that',
    'this', 'these', 'those', 'their', 'they', 'them', 'what', 'when', 'where',
    'which', 'while', 'whose', 'also', 'even', 'ever', 'just', 'more', 'most',
    'much', 'very', 'only', 'such'
  ]);
  const PHRASE_GAP_REGEX = "(?:\\s+(?!(?:that|which|who|whom|whose|what|when|where|why|if|because|while|although|though|unless|since)\\b)[a-zA-Z0-9'-]+){0,5}";

  function compilePhraseRegex(phrase) {
    const normalized = String(phrase).toLowerCase()
      .replace(/[’‘]/g, "'")
      .replace(/\s*(?:\.{2,}|…|\bsb\.?\/sth\.?|\bsb\.?|\bsth\.?)\s*/g, ' ... ')
      .replace(/\s+/g, ' ')
      .replace(/^(?:\.\.\.\s+)+|(?:\s+\.\.\.)+$/g, '')
      .trim();
    const tokens = normalized.split(' ').filter(Boolean);
    const contentCount = tokens.filter(t => t !== '...').length;
    if (contentCount < 2) return null;

    const parts = tokens.map(tok => {
      if (tok === '...') return '__GAP__';
      if (tok === "one's" || tok === 'oneself') {
        return '(?:its|his|her|their|our|my|your|one\'s|itself|himself|herself|themselves)';
      }
      const base = PHRASE_IRREGULAR_BASE[tok] || tok;
      if (PHRASE_VERB_FORMS[base]) {
        return `(?:${PHRASE_VERB_FORMS[base]})`;
      }
      const esc = tok.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      if (NON_INFLECT_PHRASE_TOKENS.has(tok) || tok.length < 3 || !/^[a-z]+$/.test(tok)) {
        return esc;
      }
      if (/[^aeiou]y$/.test(tok)) {
        const yStem = tok.slice(0, -1);
        return `(?:${esc}|${yStem}(?:ies|ied|ying))`;
      }
      if (/^[a-z]*[aeiou][bcdfgklmnprstvz]$/.test(tok)) {
        const last = tok[tok.length - 1];
        return `(?:${esc}(?:s|es|ed|ing|d)?|${esc}${last}(?:ed|ing))`;
      }
      return `${esc}(?:s|es|ed|ing|d)?`;
    });

    let pattern = '';
    if (!tokens.includes('...') && parts.length === 2 && /^(?:in|on|out|up|down|off|away|back|over|aside|together|apart|about)$/.test(tokens[1])) {
      pattern = `\\b${parts[0]}(?:\\s+(?:it|them|this|that|[a-zA-Z'-]+)){0,2}\\s+${parts[1]}\\b`;
    } else {
      for (let i = 0; i < parts.length; i++) {
        if (parts[i] === '__GAP__') {
          if (i > 0 && parts[i - 1] !== '__GAP__') pattern += PHRASE_GAP_REGEX;
        } else {
          if (pattern) pattern += '\\s+';
          pattern += parts[i];
        }
      }
      pattern = `\\b${pattern}\\b`;
    }
    try {
      return new RegExp(pattern, 'gi');
    } catch (e) {
      return null;
    }
  }

  function ensurePhraseIndex() {
    const pDict = window.KAOYAN_PHRASE_DICT || {};
    const vDict = window.KAOYAN_VOCAB_DICT || {};
    const count = Object.keys(pDict).length + Object.keys(vDict).length;
    if (cachedPhraseIndex && cachedPhraseCount === count) return cachedPhraseIndex;

    const index = new Map();
    const seenPhrases = new Set();

    function addEntry(rawPhrase, def) {
      if (!rawPhrase || !def) return;
      const phrase = String(rawPhrase).toLowerCase().trim()
        .replace(/[’‘]/g, "'")
        .replace(/\s*(?:\.{2,}|…|\bsb\.?\/sth\.?|\bsb\.?|\bsth\.?)\s*/g, ' ... ')
        .replace(/\s+/g, ' ')
        .replace(/^(?:\.\.\.\s+)+|(?:\s+\.\.\.)+$/g, '')
        .trim();
      const tokens = phrase.split(' ').filter(Boolean);
      const realWords = tokens.filter(t => t !== '...');
      if (realWords.length < 2 || seenPhrases.has(phrase)) return;
      seenPhrases.add(phrase);
      const regex = compilePhraseRegex(phrase);
      if (!regex) return;
      const entry = { phrase, def: String(def).trim(), regex, len: realWords.length };
      realWords.forEach(tok => {
        const clean = tok.replace(/[^a-z']/g, '');
        if (!clean || clean === 'sb' || clean === 'sth') return;
        const keys = new Set([clean]);
        if (PHRASE_IRREGULAR_BASE[clean]) keys.add(PHRASE_IRREGULAR_BASE[clean]);
        keys.forEach(k => {
          if (!index.has(k)) index.set(k, []);
          index.get(k).push(entry);
        });
      });
    }

    Object.keys(pDict).forEach(k => addEntry(k, pDict[k]));
    Object.keys(vDict).forEach(k => {
      if (k.includes(' ')) addEntry(k, vDict[k].def || vDict[k].full);
    });

    cachedPhraseIndex = index;
    cachedPhraseCount = count;
    return index;
  }

  function findMatchedPhrasesInSentence(clickedWord, sentenceContext) {
    if (!clickedWord || !sentenceContext || String(sentenceContext).trim().length < 3) return [];
    const sentClean = String(sentenceContext).replace(/[’‘]/g, "'").replace(/[“”"]/g, ' ');
    const index = ensurePhraseIndex();
    const rawTokens = String(clickedWord).toLowerCase().trim().split(/[\s\-]+/).filter(Boolean);
    const formSet = new Set();
    rawTokens.forEach(rt => expandPhraseWordForms(rt).forEach(f => formSet.add(f)));
    const wordForms = Array.from(formSet);
    if (!wordForms.length) return [];

    const candidateEntries = new Set();
    wordForms.forEach(wf => {
      const list = index.get(wf);
      if (list) list.forEach(item => candidateEntries.add(item));
    });

    // Also inspect current passage p.vocabulary multi-word items
    if (AppState.textData && AppState.textData.paragraphs) {
      AppState.textData.paragraphs.forEach(p => {
        (p.vocabulary || []).forEach(v => {
          if (v && v.word && v.definition && v.word.includes(' ')) {
            const pLower = v.word.toLowerCase().trim();
            if (wordForms.some(wf => pLower.includes(wf))) {
              const rx = compilePhraseRegex(pLower);
              if (rx) candidateEntries.add({ phrase: pLower, def: v.definition, regex: rx, len: pLower.split(/\s+/).length });
            }
          }
        });
      });
    }

    const clickedRx = new RegExp(`\\b(?:${wordForms.map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})\\b`, 'i');
    const matches = [];
    const seenDef = new Set();
    const seenPhrase = new Set();

    candidateEntries.forEach(item => {
      item.regex.lastIndex = 0;
      let m;
      while ((m = item.regex.exec(sentClean)) !== null) {
        if (clickedRx.test(m[0])) {
          const normDef = item.def.replace(/\s+/g, '');
          const normPhrase = item.phrase.toLowerCase();
          if (!seenDef.has(normDef) && !seenPhrase.has(normPhrase)) {
            seenDef.add(normDef);
            seenPhrase.add(normPhrase);
            matches.push({ phrase: item.phrase, def: item.def, len: item.len, matchedText: m[0] });
          }
          break;
        }
        if (m.index === item.regex.lastIndex) item.regex.lastIndex++;
      }
    });

    matches.sort((a, b) => b.len - a.len || b.phrase.length - a.phrase.length);
    return matches.slice(0, 3);
  }

  // Global Handlers for Mock Exam Interactions
  window.handleMockOptionClick = function(year, textId, qid, optKey) {
    const saved = window.StorageModule.loadMockAnswers(year, textId) || { answers: {}, isSubmitted: false };
    if (saved.isSubmitted) return;

    saved.answers[qid] = optKey;
    window.StorageModule.saveMockAnswers(year, textId, saved.answers, false);
    window.QuizModule.renderMockExam(AppState.textData, 'workspaceContent');
  };

  window.handleMockSubmit = function(year, textId) {
    const saved = window.StorageModule.loadMockAnswers(year, textId) || { answers: {}, isSubmitted: false };
    const answers = saved.answers || {};

    if (Object.keys(answers).length < 5) {
      if (!confirm(`您还有 ${5 - Object.keys(answers).length} 道题未作答，确定现在提前交卷吗？`)) {
        return;
      }
    }

    let correctCount = 0;
    AppState.textData.questions.forEach(q => {
      const corrKey = (q.options.find(o => o.is_correct) || q.options[0]).key;
      const userChoice = answers[q.qid];
      if (userChoice === corrKey) {
        correctCount++;
        window.StorageModule.removeMistake(year, textId, q.qid);
      } else {
        const wrongOpt = q.options.find(o => o.key === userChoice);
        const correctOpt = q.options.find(o => o.is_correct);
        window.StorageModule.saveMistake(year, textId, q.qid, q.stem, wrongOpt ? wrongOpt.text : '未作答', correctOpt.text);
      }
    });

    const accuracy = correctCount * 20; // 0% ~ 100%
    window.StorageModule.markTextCompleted(year, textId, accuracy);
    window.StorageModule.saveMockAnswers(year, textId, answers, true);
    window.QuizModule.renderMockExam(AppState.textData, 'workspaceContent');
  };

  window.handleMockReset = function(year, textId) {
    if (confirm('确定要清空作答记录并重新模考吗？')) {
      window.StorageModule.saveMockAnswers(year, textId, {}, false);
      window.QuizModule.renderMockExam(AppState.textData, 'workspaceContent');
    }
  };

  window.handleErrorReasonChange = function(year, textId, qid, checkbox) {
    const currentReasons = window.StorageModule.loadErrorReasons(year, textId, qid);
    const val = checkbox.value;
    let newReasons = [...currentReasons];
    if (checkbox.checked) {
      if (!newReasons.includes(val)) newReasons.push(val);
    } else {
      newReasons = newReasons.filter(r => r !== val);
    }
    window.StorageModule.saveErrorReasons(year, textId, qid, newReasons);
  };

  function setupEventListeners() {
    // 1. Topbar Controls Collapse Toggle
    const toggleTopbarBtn = document.getElementById('toggleTopbarBtn');
    const mainTopbar = document.getElementById('mainTopbar');

    if (toggleTopbarBtn && mainTopbar) {
      toggleTopbarBtn.onclick = function(e) {
        e.preventDefault();
        e.stopPropagation();
        const isCollapsed = mainTopbar.classList.toggle('controls-collapsed');
        toggleTopbarBtn.textContent = isCollapsed ? '▼' : '▲';
        toggleTopbarBtn.title = isCollapsed ? '展开功能栏' : '收起功能栏';
      };
    }

    // 1b. Workspace Layout Toolbar Collapse Toggle
    const toggleWsToolbarBtn = document.getElementById('toggleWsToolbarBtn');
    const wsToolbarTitle = document.getElementById('wsToolbarTitle');
    const wsToolbar = document.getElementById('workspaceToolbar');
    const wsToggleIcon = document.getElementById('wsToggleIcon');
    const wsToggleText = document.getElementById('wsToggleText');

    function setWorkspaceToolbarCollapsed(collapsed) {
      if (!wsToolbar) return;
      if (collapsed) {
        wsToolbar.classList.add('collapsed');
        if (wsToggleIcon) wsToggleIcon.textContent = '▼';
        if (wsToggleText) wsToggleText.textContent = '展开';
        if (toggleWsToolbarBtn) toggleWsToolbarBtn.title = '展开工作台排版栏';
      } else {
        wsToolbar.classList.remove('collapsed');
        if (wsToggleIcon) wsToggleIcon.textContent = '▲';
        if (wsToggleText) wsToggleText.textContent = '收起';
        if (toggleWsToolbarBtn) toggleWsToolbarBtn.title = '收起工作台排版栏';
      }
      try {
        localStorage.setItem('kaoyan_workspace_toolbar_collapsed', collapsed ? '1' : '0');
      } catch (e) {}
    }

    if (wsToolbar) {
      try {
        const isSavedCollapsed = localStorage.getItem('kaoyan_workspace_toolbar_collapsed') === '1';
        if (isSavedCollapsed) {
          setWorkspaceToolbarCollapsed(true);
        }
      } catch (e) {}

      if (toggleWsToolbarBtn) {
        toggleWsToolbarBtn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          const isCurrentlyCollapsed = wsToolbar.classList.contains('collapsed');
          setWorkspaceToolbarCollapsed(!isCurrentlyCollapsed);
        });
      }

      if (wsToolbarTitle) {
        wsToolbarTitle.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          const isCurrentlyCollapsed = wsToolbar.classList.contains('collapsed');
          setWorkspaceToolbarCollapsed(!isCurrentlyCollapsed);
        });
      }

      // If user clicks on the collapsed toolbar pill itself, expand it
      wsToolbar.addEventListener('click', (e) => {
        if (wsToolbar.classList.contains('collapsed')) {
          setWorkspaceToolbarCollapsed(false);
        }
      });
    }

    // 2. Year and Text dropdowns
    const examTypeSelect = document.getElementById('examTypeSelect');
    if (examTypeSelect) {
      examTypeSelect.addEventListener('change', e => {
        const sel = e.target;
        if (sel && (Date.now() - (sel.__fromPointer || 0) < 4000)) sel.blur();
        const nextType = sel.value === 'en1' ? 'en1' : 'en2';
        if (AppState.examType === nextType) return;
        AppState.examType = nextType;
        if (AppState.mode === 'vocab' || AppState.mode === 'writing') {
          AppState.mode = 'practice';
        }
        if (nextType === 'en1') {
          const en1List = window.KAOYAN_EN1_MANIFEST || [];
          if (!en1List.some(m => m.year === AppState.year)) {
            const pref = en1List.find(m => m.year === 2020) || en1List[0];
            if (pref) AppState.year = pref.year;
          }
          AppState.textId = 1;
        } else {
          const en2List = window.KAOYAN_MANIFEST || [];
          if (!en2List.some(m => m.year === AppState.year)) {
            if (en2List[0]) AppState.year = en2List[0].year;
          }
          AppState.textId = 1;
        }
        AppState.savedStepIndex = 0;
        setupYearDropdown();
        loadCurrentText();
      });
    }

    ['examTypeSelect', 'yearSelect', 'textSelect'].forEach(id => {
      const sel = document.getElementById(id);
      if (!sel) return;
      sel.addEventListener('pointerdown', () => { sel.__fromPointer = Date.now(); });
    });

    document.getElementById('yearSelect').addEventListener('change', e => {
      const sel = e.target;
      if (sel && (Date.now() - (sel.__fromPointer || 0) < 4000)) sel.blur();
      AppState.year = Number(sel.value);
      if (AppState.mode === 'writing') {
        if (window.WritingModule && window.WritingModule.onYearChange) {
          window.WritingModule.onYearChange(AppState.year);
        }
        return;
      }
      const specialSections = ['use_of_english', 'part_b', 'translation'];
      const writingSections = ['writing_a', 'writing_b'];
      if (!specialSections.includes(String(AppState.textId))) {
        if (!writingSections.includes(String(AppState.textId))) {
          if (AppState.examType !== 'en1') AppState.textId = 1;
        }
      }
      updateTextDropdown();
      AppState.savedStepIndex = 0;
      loadCurrentText();
    });

    initTextSectionPicker();

    document.getElementById('textSelect').addEventListener('change', e => {
      const sel = e.target;
      if (sel && (Date.now() - (sel.__fromPointer || 0) < 4000)) sel.blur();
      const val = sel.value;
      AppState.textId = isNaN(Number(val)) ? val : Number(val);
      syncTextSectionPicker();
      AppState.savedStepIndex = 0;
      loadCurrentText();
    });

    // 3. Mode Toggles
    const practiceBtn = document.getElementById('practiceModeBtn');
    const reviewBtn = document.getElementById('reviewModeBtn');
    const vocabBtn = document.getElementById('vocabModeBtn');

    practiceBtn.addEventListener('click', () => {
      if (isUnifiedModeHidden()) return;
      if (AppState.mode === 'practice') return;
      AppState.lastReadingMode = 'practice';
      AppState.mode = 'practice';
      AppState.savedStepIndex = 0;
      saveState();
      loadCurrentText();
    });

    reviewBtn.addEventListener('click', () => {
      if (isUnifiedModeHidden()) return;
      if (AppState.mode === 'review') return;
      AppState.lastReadingMode = 'review';
      AppState.mode = 'review';
      AppState.savedStepIndex = 0;
      saveState();
      loadCurrentText();
    });

    if (vocabBtn) {
      vocabBtn.addEventListener('click', () => {
        if (AppState.mode === 'vocab') return;
        if (AppState.mode !== 'vocab') {
          AppState.lastReadingMode = AppState.mode;
        }
        AppState.mode = 'vocab';
        saveState();
        loadCurrentText();
      });
    }

    const writingBtn = document.getElementById('writingModeBtn');
    if (writingBtn) {
      writingBtn.addEventListener('click', () => {
        if (AppState.mode === 'writing') return;
        if (AppState.mode !== 'writing') {
          AppState.lastReadingMode = AppState.mode;
        }
        AppState.mode = 'writing';
        saveState();
        loadCurrentText();
      });
    }

    window.exitVocabMode = function() {
      const targetMode = (AppState.lastReadingMode && AppState.lastReadingMode !== 'vocab')
        ? AppState.lastReadingMode
        : 'practice';
      AppState.mode = targetMode;
      AppState.savedStepIndex = 0;
      saveState();
      loadCurrentText();
    };

    // 4. Submode Toggle (Mock vs Step)
    const mockBtn = document.getElementById('submodeMockBtn');
    const stepBtn = document.getElementById('submodeStepBtn');

    if (mockBtn && stepBtn) {
      mockBtn.addEventListener('click', () => {
        if (AppState.practiceSubmode === 'mock') return;
        AppState.practiceSubmode = 'mock';
        mockBtn.classList.add('active');
        stepBtn.classList.remove('active');
        loadCurrentText();
      });

      stepBtn.addEventListener('click', () => {
        if (AppState.practiceSubmode === 'step') return;
        AppState.practiceSubmode = 'step';
        stepBtn.classList.add('active');
        mockBtn.classList.remove('active');
        loadCurrentText();
      });
    }

    // 5. Review Submode Toggle (Mode 1 vs Mode 2)
    const reviewMode1Btn = document.getElementById('reviewMode1Btn');
    const reviewMode2Btn = document.getElementById('reviewMode2Btn');

    if (reviewMode1Btn && reviewMode2Btn) {
      reviewMode1Btn.addEventListener('click', () => {
        if (AppState.reviewSubmode === 'mode1') return;
        AppState.reviewSubmode = 'mode1';
        try { localStorage.setItem('kaoyan_review_submode', 'mode1'); } catch(e) {}
        reviewMode1Btn.classList.add('active');
        reviewMode2Btn.classList.remove('active');
        loadCurrentText();
      });

      reviewMode2Btn.addEventListener('click', () => {
        if (AppState.reviewSubmode === 'mode2') return;
        AppState.reviewSubmode = 'mode2';
        try { localStorage.setItem('kaoyan_review_submode', 'mode2'); } catch(e) {}
        reviewMode2Btn.classList.add('active');
        reviewMode1Btn.classList.remove('active');
        loadCurrentText();
      });
    }

    function goPrev() {
      if (AppState.stepIndex > 0) {
        AppState.stepIndex--;
        renderCurrentStep();
        updateUIControls();
      }
    }

    function goNext() {
      if (AppState.stepIndex < AppState.steps.length - 1) {
        AppState.stepIndex++;
        renderCurrentStep();
        updateUIControls();
      }
    }

    const prevBtn = document.getElementById('prevBtn');
    const nextBtn = document.getElementById('nextBtn');
    const floatPrevBtn = document.getElementById('floatPrevBtn');
    const floatNextBtn = document.getElementById('floatNextBtn');

    if (prevBtn) prevBtn.addEventListener('click', goPrev);
    if (nextBtn) nextBtn.addEventListener('click', goNext);
    if (floatPrevBtn) floatPrevBtn.addEventListener('click', goPrev);
    if (floatNextBtn) floatNextBtn.addEventListener('click', goNext);

    const resetBtn = document.getElementById('resetBtn');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        AppState.stepIndex = 0;
        renderCurrentStep({ forceTop: true });
        updateUIControls();
      });
    }

    document.getElementById('jumpSelect').addEventListener('change', e => {
      const idx = Number(e.target.value);
      if (!isNaN(idx) && idx >= 0 && idx < AppState.steps.length) {
        if (AppState.isFullMode) {
          const targetStep = AppState.steps[idx];
          if (targetStep && targetStep.section === 3 && targetStep.meta?.qid) {
            jumpToReviewQuestion(targetStep.meta.qid);
            return;
          }
        }
        AppState.stepIndex = idx;
        renderCurrentStep({ forceTop: true });
        updateUIControls();
      }
    });

    document.getElementById('toggleAllBtn').addEventListener('click', () => {
      AppState.isFullMode = !AppState.isFullMode;
      renderCurrentStep({ forceTop: true });
      updateUIControls();
    });

    document.getElementById('themeSelect').addEventListener('change', e => {
      AppState.theme = e.target.value;
      applyTheme(AppState.theme);
      saveState();
    });

    const tabLeftBtn = document.getElementById('tabLeftBtn');
    const tabRightBtn = document.getElementById('tabRightBtn');
    const mainLayout = document.getElementById('mainLayout');

    if (tabLeftBtn && tabRightBtn && mainLayout) {
      tabLeftBtn.addEventListener('click', () => {
        mainLayout.className = 'layout show-left';
        tabLeftBtn.classList.add('active');
        tabRightBtn.classList.remove('active');
      });
      tabRightBtn.addEventListener('click', () => {
        mainLayout.className = 'layout show-right';
        tabRightBtn.classList.add('active');
        tabLeftBtn.classList.remove('active');
      });
    }
  }

  function attachYuqueFrameShortcuts(frame) {
    if (!frame) return;
    const bind = () => {
      try {
        const win = frame.contentWindow;
        const doc = frame.contentDocument || (win && win.document);
        if (!win || !doc) return;
        if (win.__yuqueShortcuts) win.removeEventListener('keydown', win.__yuqueShortcuts);
        win.__yuqueShortcuts = e => {
          const tag = (e.target && e.target.tagName) || '';
          if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || (e.target && e.target.isContentEditable)) return;
          if (e.altKey || e.ctrlKey || e.metaKey) return;
          if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') {
            e.preventDefault();
            const nextBtn = doc.getElementById('next');
            if (nextBtn && !nextBtn.disabled) nextBtn.click();
          } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
            e.preventDefault();
            const prevBtn = doc.getElementById('prev');
            if (prevBtn && !prevBtn.disabled) prevBtn.click();
          }
        };
        win.addEventListener('keydown', win.__yuqueShortcuts);

        // Enhance Yuque frame with subtle minimalist scrollbars and resizable columns
        setupYuqueIframeSplitAndScroll(win, doc);
      } catch (err) {}
    };
    frame.addEventListener('load', bind);
    bind();
  }

  function setStyleVar(el, prop, val) {
    if (!el || !el.style) return;
    if (typeof el.style.setProperty === 'function') {
      el.style.setProperty(prop, val);
    } else {
      el.style[prop] = val;
    }
  }

  function getStyleVar(el, prop) {
    if (!el || !el.style) return '';
    if (typeof el.style.getPropertyValue === 'function') {
      return el.style.getPropertyValue(prop);
    }
    return el.style[prop] || '';
  }

  function setupMainSplitResizer() {
    const mainLayout = document.getElementById('mainLayout');
    const resizer = document.getElementById('mainSplitResizer');
    if (!mainLayout || !resizer) return;
    const leftPanel = (typeof mainLayout.querySelector === 'function')
      ? mainLayout.querySelector('.panel.left-panel')
      : (document.querySelector?.('.panel.left-panel') || null);
    const rightPanel = (typeof mainLayout.querySelector === 'function')
      ? mainLayout.querySelector('.panel.right-panel')
      : (document.querySelector?.('.panel.right-panel') || null);
    if (!leftPanel || !rightPanel) return;

    const storageKey = 'KAOYAN_MAIN_SPLIT_RATIO';
    const defaultPct = 50;

    let savedPct = 50;
    try {
      savedPct = parseFloat(localStorage.getItem(storageKey) || defaultPct.toString());
    } catch(e) {}
    const initialRatio = (!isNaN(savedPct) && savedPct >= 20 && savedPct <= 80) ? savedPct : defaultPct;
    setStyleVar(mainLayout, '--main-split-left', `${initialRatio}%`);

    let isDragging = false;
    let startX = 0;
    let startWidth = 0;
    let containerWidth = 0;

    const onPointerDown = (e) => {
      if (e.preventDefault) e.preventDefault();
      isDragging = true;
      if (resizer.classList?.add) resizer.classList.add('is-dragging');
      if (document.body?.classList?.add) document.body.classList.add('is-split-resizing');

      const rect = (typeof mainLayout.getBoundingClientRect === 'function')
        ? mainLayout.getBoundingClientRect()
        : { width: 1000, left: 0 };
      containerWidth = rect.width;
      startX = e.clientX || 0;
      startWidth = (typeof leftPanel.getBoundingClientRect === 'function')
        ? leftPanel.getBoundingClientRect().width
        : (containerWidth * initialRatio / 100);

      const onPointerMove = (moveEvt) => {
        if (!isDragging || containerWidth <= 0) return;
        const deltaX = (moveEvt.clientX || 0) - startX;
        let newWidth = startWidth + deltaX;
        const minPx = Math.max(280, containerWidth * 0.20);
        const maxPx = Math.min(containerWidth - 280, containerWidth * 0.80);
        newWidth = Math.max(minPx, Math.min(maxPx, newWidth));
        const pct = (newWidth / containerWidth) * 100;
        setStyleVar(mainLayout, '--main-split-left', `${pct.toFixed(2)}%`);
      };

      const onPointerUp = () => {
        if (!isDragging) return;
        isDragging = false;
        if (resizer.classList?.remove) resizer.classList.remove('is-dragging');
        if (document.body?.classList?.remove) document.body.classList.remove('is-split-resizing');

        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
        window.removeEventListener('pointercancel', onPointerUp);

        if (containerWidth > 0 && typeof leftPanel.getBoundingClientRect === 'function') {
          const finalPct = ((leftPanel.getBoundingClientRect().width / containerWidth) * 100).toFixed(2);
          try { localStorage.setItem(storageKey, finalPct); } catch(e) {}
        }
      };

      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerUp);
      window.addEventListener('pointercancel', onPointerUp);
    };

    if (resizer.addEventListener) {
      resizer.addEventListener('pointerdown', onPointerDown);

      resizer.addEventListener('dblclick', () => {
        setStyleVar(mainLayout, '--main-split-left', `${defaultPct}%`);
        try { localStorage.setItem(storageKey, defaultPct.toString()); } catch(e) {}
      });

      resizer.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          if (e.preventDefault) e.preventDefault();
          const currentPct = parseFloat(getStyleVar(mainLayout, '--main-split-left')) || defaultPct;
          const delta = e.key === 'ArrowLeft' ? -2 : 2;
          const newPct = Math.max(20, Math.min(80, currentPct + delta));
          setStyleVar(mainLayout, '--main-split-left', `${newPct.toFixed(2)}%`);
          try { localStorage.setItem(storageKey, newPct.toFixed(2)); } catch(e) {}
        }
      });
    }
  }

  function setupYuqueIframeSplitAndScroll(win, doc) {
    if (!win || !doc || !doc.head) return;

    if (!doc.getElementById('__yuque_enhanced_styles')) {
      const style = doc.createElement('style');
      style.id = '__yuque_enhanced_styles';
      style.textContent = `
        /* Universal sleek & subtle scrollbars in iframe */
        *::-webkit-scrollbar,
        #leftPane::-webkit-scrollbar,
        #rightPane::-webkit-scrollbar,
        #leftScroll::-webkit-scrollbar,
        #rightScroll::-webkit-scrollbar,
        .scroll::-webkit-scrollbar {
          width: 5px !important;
          height: 5px !important;
        }
        *::-webkit-scrollbar-track,
        #leftPane::-webkit-scrollbar-track,
        #rightPane::-webkit-scrollbar-track,
        #leftScroll::-webkit-scrollbar-track,
        #rightScroll::-webkit-scrollbar-track,
        .scroll::-webkit-scrollbar-track {
          background: transparent !important;
        }
        *::-webkit-scrollbar-thumb,
        #leftPane::-webkit-scrollbar-thumb,
        #rightPane::-webkit-scrollbar-thumb,
        #leftScroll::-webkit-scrollbar-thumb,
        #rightScroll::-webkit-scrollbar-thumb,
        .scroll::-webkit-scrollbar-thumb {
          background: rgba(0, 0, 0, 0.14) !important;
          border-radius: 999px !important;
          border: none !important;
          transition: background-color 0.2s ease !important;
        }
        *::-webkit-scrollbar-thumb:hover,
        #leftPane::-webkit-scrollbar-thumb:hover,
        #rightPane::-webkit-scrollbar-thumb:hover,
        #leftScroll::-webkit-scrollbar-thumb:hover,
        #rightScroll::-webkit-scrollbar-thumb:hover,
        .scroll::-webkit-scrollbar-thumb:hover {
          background: rgba(0, 0, 0, 0.32) !important;
        }
        *::-webkit-scrollbar-button {
          display: none !important;
          width: 0 !important;
          height: 0 !important;
        }
        * {
          scrollbar-width: thin !important;
          scrollbar-color: rgba(0, 0, 0, 0.14) transparent !important;
        }

        /* Pure CSS Grid Split Columns (Zero layout disruption & zero MutationObserver) */
        .layout {
          position: relative !important;
        }
        .layout.single {
          grid-template-columns: 1fr !important;
        }
        .layout.split {
          grid-template-columns: minmax(280px, var(--yuque-split-left, 44%)) minmax(320px, 1fr) !important;
        }
        .layout:not(.single):not(.split) {
          grid-template-columns: minmax(280px, var(--yuque-split-left, 52%)) minmax(320px, 1fr) !important;
        }

        /* Floating Divider Resizer Bar */
        .split-resizer {
          position: absolute !important;
          top: 10px !important;
          bottom: 10px !important;
          left: calc(var(--yuque-split-left, 44%) + 5px) !important;
          width: 14px !important;
          margin-left: -7px !important;
          z-index: 50 !important;
          cursor: col-resize !important;
          display: flex !important;
          align-items: center !important;
          justify-content: center !important;
          user-select: none !important;
          -webkit-user-select: none !important;
          touch-action: none !important;
          background: transparent !important;
        }
        .layout.single .split-resizer,
        .leftPanel[hidden] ~ .split-resizer {
          display: none !important;
        }
        .split-resizer::before {
          content: '' !important;
          position: absolute !important;
          top: 0 !important;
          bottom: 0 !important;
          left: 50% !important;
          transform: translateX(-50%) !important;
          width: 2px !important;
          background: rgba(0, 0, 0, 0.12) !important;
          transition: background-color 0.15s ease, width 0.15s ease !important;
        }
        .split-resizer:hover::before,
        .split-resizer.is-dragging::before {
          background: #2563eb !important;
          width: 3px !important;
        }
        .split-resizer-handle {
          width: 4px !important;
          height: 38px !important;
          border-radius: 999px !important;
          background: #94a3b8 !important;
          opacity: 0.5 !important;
          transition: opacity 0.15s, background-color 0.15s, height 0.15s !important;
          pointer-events: none !important;
        }
        .split-resizer:hover .split-resizer-handle,
        .split-resizer.is-dragging .split-resizer-handle {
          opacity: 1 !important;
          background: #2563eb !important;
          height: 52px !important;
        }
        body.is-split-resizing {
          user-select: none !important;
          -webkit-user-select: none !important;
          cursor: col-resize !important;
        }
        body.is-split-resizing * {
          user-select: none !important;
          -webkit-user-select: none !important;
          cursor: col-resize !important;
        }
      `;
      doc.head.appendChild(style);
    }

    const layout = doc.querySelector('.layout');
    if (!layout) return;

    const leftPanel = layout.querySelector('.leftPanel') || layout.querySelector('#leftPanel') || layout.firstElementChild;
    const rightPanel = layout.querySelector('.rightPanel') || layout.querySelector('#rightPanel') || layout.lastElementChild;
    if (!leftPanel || !rightPanel || leftPanel === rightPanel) return;

    let resizer = doc.getElementById('yuqueSplitResizer');
    if (!resizer) {
      resizer = doc.createElement('div');
      resizer.className = 'split-resizer';
      resizer.id = 'yuqueSplitResizer';
      resizer.setAttribute('role', 'separator');
      resizer.setAttribute('aria-orientation', 'vertical');
      resizer.setAttribute('tabindex', '0');
      resizer.title = '拖动调整左右分栏比例，双击恢复默认';
      resizer.innerHTML = '<div class="split-resizer-handle"></div>';
      layout.appendChild(resizer);
    }

    const isReviewMode = !!doc.getElementById('leftStage') || layout.classList.contains('split') || layout.classList.contains('single');
    const storageKey = isReviewMode ? 'KAOYAN_YUQUE_REVIEW_SPLIT_RATIO' : 'KAOYAN_YUQUE_PRACTICE_SPLIT_RATIO';
    const defaultPct = isReviewMode ? 44 : 52;

    const savedPct = parseFloat(localStorage.getItem(storageKey) || defaultPct.toString());
    const initialRatio = (!isNaN(savedPct) && savedPct >= 20 && savedPct <= 80) ? savedPct : defaultPct;
    layout.style.setProperty('--yuque-split-left', `${initialRatio}%`);

    if (!resizer.__resizerBound) {
      resizer.__resizerBound = true;
      let isDragging = false;
      let startX = 0;
      let startWidth = 0;
      let containerWidth = 0;

      const onPointerDown = (e) => {
        if (e.preventDefault) e.preventDefault();
        isDragging = true;
        if (resizer.classList?.add) resizer.classList.add('is-dragging');
        if (doc.body?.classList?.add) doc.body.classList.add('is-split-resizing');
        if (document.body?.classList?.add) document.body.classList.add('is-split-resizing');

        const rect = (typeof layout.getBoundingClientRect === 'function')
          ? layout.getBoundingClientRect()
          : { width: 1000, left: 0 };
        containerWidth = rect.width;
        startX = e.clientX || 0;
        startWidth = (typeof leftPanel.getBoundingClientRect === 'function')
          ? leftPanel.getBoundingClientRect().width
          : (containerWidth * initialRatio / 100);

        const onPointerMove = (moveEvt) => {
          if (!isDragging || containerWidth <= 0) return;
          const currentX = moveEvt.clientX || 0;
          const deltaX = currentX - startX;
          let newWidth = startWidth + deltaX;
          const minPx = Math.max(260, containerWidth * 0.20);
          const maxPx = Math.min(containerWidth - 260, containerWidth * 0.80);
          newWidth = Math.max(minPx, Math.min(maxPx, newWidth));
          const pct = (newWidth / containerWidth) * 100;
          layout.style.setProperty('--yuque-split-left', `${pct.toFixed(2)}%`);
        };

        const onPointerUp = () => {
          if (!isDragging) return;
          isDragging = false;
          if (resizer.classList?.remove) resizer.classList.remove('is-dragging');
          if (doc.body?.classList?.remove) doc.body.classList.remove('is-split-resizing');
          if (document.body?.classList?.remove) document.body.classList.remove('is-split-resizing');

          win.removeEventListener('pointermove', onPointerMove);
          win.removeEventListener('pointerup', onPointerUp);
          win.removeEventListener('pointercancel', onPointerUp);
          window.removeEventListener('pointermove', onPointerMove);
          window.removeEventListener('pointerup', onPointerUp);
          window.removeEventListener('pointercancel', onPointerUp);

          if (containerWidth > 0 && typeof leftPanel.getBoundingClientRect === 'function') {
            const finalPct = ((leftPanel.getBoundingClientRect().width / containerWidth) * 100).toFixed(2);
            try { localStorage.setItem(storageKey, finalPct); } catch(e) {}
          }
        };

        win.addEventListener('pointermove', onPointerMove);
        win.addEventListener('pointerup', onPointerUp);
        win.addEventListener('pointercancel', onPointerUp);
        window.addEventListener('pointermove', onPointerMove);
        window.addEventListener('pointerup', onPointerUp);
        window.addEventListener('pointercancel', onPointerUp);
      };

      resizer.addEventListener('pointerdown', onPointerDown);

      resizer.addEventListener('dblclick', () => {
        layout.style.setProperty('--yuque-split-left', `${defaultPct}%`);
        try { localStorage.setItem(storageKey, defaultPct.toString()); } catch(e) {}
      });
    }
  }

  function setupKeyboardShortcuts() {
    window.addEventListener('keydown', e => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA') return;
      if (AppState.mode === 'vocab' || AppState.mode === 'writing') return;

      const syntaxModal = document.getElementById('syntaxModal');
      if (syntaxModal && syntaxModal.classList.contains('show')) {
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          navigateSyntaxSentence(1);
          return;
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          navigateSyntaxSentence(-1);
          return;
        } else if (e.key === 'Escape') {
          closeSyntaxModal();
          return;
        }
      }

      // Interactive writing iframe (Part A 小作文 / Part B 大作文): ArrowLeft (上一步) / ArrowRight (下一步)
      if (isInteractiveWritingActive(AppState.textId)) {
        const cfg = WRITING_WORKSPACES[AppState.textId];
        const wbFrame = document.getElementById('writingBFrame');
        if (wbFrame && cfg && cfg.shortcuts) {
          try {
            const doc = wbFrame.contentDocument || (wbFrame.contentWindow && wbFrame.contentWindow.document);
            if (isWritingFrameModalOpen(doc, cfg.shortcuts)) return;
            if (e.key === 'ArrowRight' || e.key === 'PageDown') {
              e.preventDefault();
              const nextBtn = doc && doc.getElementById(cfg.shortcuts.nextId);
              if (nextBtn && !nextBtn.disabled) nextBtn.click();
              return;
            } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
              e.preventDefault();
              const prevBtn = doc && doc.getElementById(cfg.shortcuts.prevId);
              if (prevBtn && !prevBtn.disabled) prevBtn.click();
              return;
            }
          } catch (err) {}
        }
        return;
      }

      // Practice mode: forward keyboard shortcuts to iframe
      if (AppState.mode === 'practice' || (AppState.mode === 'review' && AppState.reviewSubmode === 'mode2')) {
        const frame = document.getElementById(AppState.mode === 'practice' ? 'yuquePracticeFrame' : 'yuqueReviewFrame');
        if (frame) {
          try {
            const doc = frame.contentDocument || (frame.contentWindow && frame.contentWindow.document);
            if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') {
              e.preventDefault();
              const nextBtn = doc && doc.getElementById('next');
              if (nextBtn && !nextBtn.disabled) nextBtn.click();
              return;
            } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
              e.preventDefault();
              const prevBtn = doc && doc.getElementById('prev');
              if (prevBtn && !prevBtn.disabled) prevBtn.click();
              return;
            }
          } catch (err) {}
        }
      }

      if (e.key === 'ArrowRight' || e.key === ' ') {
        e.preventDefault();
        const floatNext = document.getElementById('floatNextBtn');
        if (floatNext && !floatNext.disabled) floatNext.click();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        const floatPrev = document.getElementById('floatPrevBtn');
        if (floatPrev && !floatPrev.disabled) floatPrev.click();
      } else if (e.key === 'Escape') {
        const overlay = document.getElementById('syntaxOverlay');
        const modal = document.getElementById('syntaxModal');
        const transStrategy = document.getElementById('transStrategyModal');
        if (overlay) overlay.classList.remove('show');
        const popup = document.getElementById('vocabPopup');
        const stats = document.getElementById('statsModal');
        const exp = document.getElementById('exportModal');
        if (modal) modal.classList.remove('show');
        if (transStrategy) transStrategy.classList.remove('show');
        if (popup) popup.classList.remove('show');
        if (stats) stats.classList.remove('show');
        if (exp) exp.classList.remove('show');
      } else if (e.key === 'f' || e.key === 'F') {
        document.getElementById('toggleAllBtn').click();
      } else if (e.key === 'm' || e.key === 'M') {
        if (AppState.mode === 'practice') {
          document.getElementById('reviewModeBtn').click();
        } else {
          document.getElementById('practiceModeBtn').click();
        }
      }
    });
  }

  window.loadCurrentText = loadCurrentText;
  window.setupYearDropdown = setupYearDropdown;
  window.addEventListener('DOMContentLoaded', init);
})();
