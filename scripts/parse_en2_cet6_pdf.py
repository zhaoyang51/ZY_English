import os
import sys
import re
import json
import collections
import pymupdf

sys.stdout.reconfigure(encoding='utf-8')

PDF_PATH = '08_英二+六级_例句构词版.pdf'
OUTPUT_JS = 'data/vocab_en2_cet6.js'


def extract_page_rows(page):
    drawings = page.get_drawings()
    row_rects = []
    sub_y_lines = []
    for d in drawings:
        r = d['rect']
        if d.get('fill') is None and abs(r.x0 - 22.0) < 2 and abs(r.x1 - 573.27) < 3 and r.height > 5:
            row_rects.append(r)
        elif abs(r.x0 - 215.0) < 2 and abs(r.x1 - 573.27) < 3 and r.height < 1:
            sub_y_lines.append(r.y0)
    row_rects.sort(key=lambda r: r.y0)
    sub_y_lines.sort()

    all_spans = []
    for b in page.get_text('dict')['blocks']:
        if b['type'] != 0:
            continue
        for l in b['lines']:
            if abs(l['dir'][1]) > 0.01:
                continue
            if l['bbox'][1] < 80 or l['bbox'][3] > 795:
                continue
            for s in l['spans']:
                if s['size'] >= 20 or not s['text']:
                    continue
                all_spans.append({
                    'x0': s['bbox'][0],
                    'x1': s['bbox'][2],
                    'y0': s['bbox'][1],
                    'y1': s['bbox'][3],
                    'ymid': (s['bbox'][1] + s['bbox'][3]) / 2.0,
                    'size': round(s['size'], 1),
                    'font': s['font'],
                    'color': s['color'],
                    'text': s['text'],
                })
    return row_rects, sub_y_lines, all_spans


def group_spans_into_lines(spans):
    if not spans:
        return []
    spans = sorted(spans, key=lambda s: (round(s['ymid'], 1), s['x0']))
    lines = []
    cur = [spans[0]]
    cur_y = spans[0]['ymid']
    for s in spans[1:]:
        if abs(s['ymid'] - cur_y) <= 3.0:
            cur.append(s)
        else:
            cur.sort(key=lambda x: x['x0'])
            lines.append(cur)
            cur = [s]
            cur_y = s['ymid']
    cur.sort(key=lambda x: x['x0'])
    lines.append(cur)
    return lines


def line_text(line_spans):
    return ''.join(s['text'] for s in line_spans)


def join_col0_lines(lines):
    parts = [line_text(l).strip() for l in lines]
    parts = [p for p in parts if p]
    if not parts:
        return ''
    out = parts[0]
    for p in parts[1:]:
        if out.endswith('/') or p.startswith('/'):
            out += ' ' + p
        elif '续' in p:
            out += ' ' + p
        else:
            out += p
    return re.sub(r'\s*/\s*', ' / ', out).strip()


def join_wrapped_lines(lines, wrap_x_threshold, preserve_paragraph_prefixes=False):
    if not lines:
        return ''
    out = ''
    prev_x1 = 0.0
    for l in lines:
        raw = line_text(l)
        t = raw.strip()
        if not t:
            continue
        x1_end = l[-1]['x1']
        if not out:
            out = t
        elif preserve_paragraph_prefixes and re.match(r'^(推导|构词)：', t):
            out += '\n' + t
        elif re.search(r'[a-zA-Z0-9\-\.\,\;\:\?\!\'\"]$', out) and re.match(r'^[a-zA-Z0-9\-\'\"]', t):
            if prev_x1 < wrap_x_threshold:
                out += ' ' + t
            else:
                out += t
        else:
            out += t
        prev_x1 = x1_end
    return out


def join_en_lines(lines):
    if not lines:
        return ''
    parts = []
    for l in lines:
        t = line_text(l).strip()
        if t:
            parts.append(t)
    out = ''
    for p in parts:
        if not out:
            out = p
        elif re.match(r'^(辅助题干|原始选项)', p):
            out += '\n' + p
        else:
            out += ' ' + p
    return re.sub(r' {2,}', ' ', out).strip()


def join_zh_lines(lines):
    if not lines:
        return ''
    out = ''
    prev_x1 = 0.0
    for l in lines:
        t = line_text(l).strip()
        if not t:
            continue
        x1_end = l[-1]['x1']
        if not out:
            out = t
        elif re.match(r'^(辅助题干|原始选项)', t):
            out += '\n' + t
        elif re.search(r'[a-zA-Z0-9]$', out) and re.match(r'^[a-zA-Z0-9]', t) and prev_x1 < 550.0:
            out += ' ' + t
        else:
            out += t
        prev_x1 = x1_end
    return out


def is_zh_paragraph(p_lines):
    txt = ''.join(line_text(l) for l in p_lines).strip()
    if txt.startswith(('原始选项：', '辅助题干')):
        # Check text after the first colon
        after = txt.split('：', 1)[1] if '：' in txt else txt
        cjk_cnt = len(re.findall(r'[\u4e00-\u9fff]', after))
        asc_cnt = len(re.findall(r'[a-zA-Z]', after))
        return cjk_cnt >= asc_cnt
    cjk_cnt = len(re.findall(r'[\u4e00-\u9fff]', txt))
    asc_cnt = len(re.findall(r'[a-zA-Z]', txt))
    if cjk_cnt > asc_cnt:
        return True
    has_times = any('Times' in s['font'] for l in p_lines for s in l)
    return (not has_times) and cjk_cnt > 0


def parse_c4_blocks(c4_blocks):
    prov_lines = []
    body_blocks = []
    for blk in c4_blocks:
        b_body = []
        for l in blk:
            if all(s['size'] <= 7.5 for s in l):
                prov_lines.append(l)
            else:
                b_body.append(l)
        if b_body:
            body_blocks.append(b_body)

    en_lines = []
    zh_lines = []
    for blk in body_blocks:
        paragraphs = []
        cur_p = [blk[0]]
        for prev_l, l in zip(blk, blk[1:]):
            gap = l[0]['y0'] - prev_l[0]['y0']
            if gap > 14.5:
                paragraphs.append(cur_p)
                cur_p = [l]
            else:
                cur_p.append(l)
        paragraphs.append(cur_p)

        for p in paragraphs:
            if is_zh_paragraph(p):
                zh_lines.extend(p)
            else:
                en_lines.extend(p)

    en_text = join_en_lines(en_lines)
    zh_text = join_zh_lines(zh_lines)
    prov_text = join_wrapped_lines(prov_lines, 555.0)
    return en_text, zh_text, prov_text


def get_freq_tier(freq):
    if freq >= 20:
        return '核心高频 (20次以上)'
    if freq >= 10:
        return '高频考词 (10-19次)'
    if freq >= 5:
        return '中频考词 (5-9次)'
    if freq >= 2:
        return '低频速刷 (2-4次)'
    if freq == 1:
        return '偶考词汇 (1次)'
    return '补充扩展 (0次)'


def parse_pdf():
    print(f'Opening PDF: {PDF_PATH}...')
    doc = pymupdf.open(PDF_PATH)
    print(f'Total pages: {len(doc)}')

    words = []
    cur_word = None

    for pno in range(2, len(doc)):
        page = doc[pno]
        row_rects, sub_y_lines, all_spans = extract_page_rows(page)
        for rr in row_rects:
            r_spans = [s for s in all_spans if rr.y0 - 2 <= s['ymid'] <= rr.y1 + 2]
            c0_lines = group_spans_into_lines([s for s in r_spans if s['x0'] < 97.5])
            c1_lines = group_spans_into_lines([s for s in r_spans if 97.5 <= s['x0'] < 124.5])
            c2_lines = group_spans_into_lines([s for s in r_spans if 124.5 <= s['x0'] < 214.5])

            c0_txt = join_col0_lines(c0_lines)
            is_cont = '（续）' in c0_txt or '(续)' in c0_txt
            clean_w = c0_txt.replace('（续）', '').replace('(续)', '').strip()

            if not is_cont:
                c1_txt = ''.join(line_text(l).strip() for l in c1_lines).strip()
                cur_word = {
                    'word': clean_w,
                    'freq': int(c1_txt),
                    'col2_lines': list(c2_lines),
                    'senses': []
                }
                words.append(cur_word)
            else:
                if c2_lines and cur_word is not None:
                    cur_word['col2_lines'].extend(c2_lines)

            dividers = [rr.y0] + [y for y in sub_y_lines if rr.y0 + 2 < y < rr.y1 - 2] + [rr.y1]
            for bi in range(len(dividers) - 1):
                yt, yb = dividers[bi], dividers[bi + 1]
                c3_lines = group_spans_into_lines([s for s in r_spans if 214.5 <= s['x0'] < 319.5 and yt - 2 <= s['ymid'] <= yb + 2])
                c4_lines = group_spans_into_lines([s for s in r_spans if s['x0'] >= 319.5 and yt - 2 <= s['ymid'] <= yb + 2])

                c3_txt = join_wrapped_lines(c3_lines, 300.0)
                is_new_sense = True
                if is_cont and bi == 0 and cur_word and cur_word['senses']:
                    if not c3_txt:
                        is_new_sense = False
                    elif re.match(r'^[\d\+\=（）\(\)\s]+$', c3_txt):
                        is_new_sense = False
                    elif not re.match(r'^(?:[a-zA-Z]+\.|[a-zA-Z]+/[a-zA-Z]+|短语|词组|前缀|后缀)', c3_txt):
                        if not re.search(r'[（\(]\d+\+\d+=\d+[）\)]$', cur_word['senses'][-1]['c3_txt']):
                            is_new_sense = False

                if is_new_sense:
                    cur_word['senses'].append({
                        'c3_lines': list(c3_lines),
                        'c3_txt': c3_txt,
                        'c4_blocks': [c4_lines] if c4_lines else []
                    })
                else:
                    prev_sense = cur_word['senses'][-1]
                    if c3_lines:
                        prev_sense['c3_lines'].extend(c3_lines)
                        prev_sense['c3_txt'] = join_wrapped_lines(prev_sense['c3_lines'], 300.0)
                    if c4_lines:
                        prev_sense['c4_blocks'].append(c4_lines)

    # Transform to VocabModule schema
    dataset = []
    tier_counts = collections.Counter()
    seen_words = collections.Counter()

    for idx, w in enumerate(words, 1):
        word_str = w['word']
        seen_words[word_str.lower()] += 1
        freq = w['freq']
        tier = get_freq_tier(freq)
        tier_counts[tier] += 1
        morphology = join_wrapped_lines(w['col2_lines'], 200.0, preserve_paragraph_prefixes=True)

        exam_uses = []
        meaning_items = []
        primary_sentence = ''
        primary_zh = ''
        primary_prov = ''

        for s_idx, s in enumerate(w['senses'], 1):
            c3 = s['c3_txt'].strip()
            # Clean accidental spaces inside (A+B=C) parens
            c3 = re.sub(r'([（\(]\s*\d+\s*\+\s*\d+\s*=\s*)([\d\s]+)([）\)])',
                        lambda m: m.group(1) + re.sub(r'\s+', '', m.group(2)) + m.group(3), c3)
            en_txt, zh_txt, prov_txt = parse_c4_blocks(s['c4_blocks'])
            if not c3 and not en_txt and not zh_txt:
                continue

            # Extract A+B=C
            cet_f = 0
            ky_f = 0
            tot_f = 0
            fm = re.search(r'[（\(]\s*(\d+)\s*\+\s*(\d+)\s*=\s*(\d+)\s*[）\)]', c3)
            if fm:
                cet_f = int(fm.group(1))
                ky_f = int(fm.group(2))
                tot_f = int(fm.group(3))

            # Clean meaning item without trailing (A+B=C) for concise summary
            m_clean = re.sub(r'[（\(]\s*\d+\s*\+\s*\d+\s*=\s*\d+\s*[）\)]$', '', c3).strip()
            if m_clean:
                meaning_items.append(m_clean)

            exam_uses.append({
                'itemNum': len(exam_uses) + 1,
                'posMeaning': c3,
                'freq': tot_f,
                'cetFreq': cet_f,
                'kaoyanFreq': ky_f,
                'sentence': en_txt,
                'translation': zh_txt,
                'provenance': prov_txt
            })

            if not primary_sentence and en_txt:
                primary_sentence = en_txt
                primary_zh = zh_txt
                primary_prov = prov_txt

        entry = {
            'rank': idx,
            'word': word_str,
            'freq': freq,
            'category': tier,
            'subbook': f'考频 {freq} 次',
            'morphology': morphology,
            'meaning': '；'.join(meaning_items),
            'examUses': exam_uses,
            'sentence': primary_sentence,
            'sentenceZh': primary_zh,
            'provenance': primary_prov
        }
        dataset.append(entry)

    print(f'Total words parsed: {len(dataset)}')
    print('Duplicate word spellings:', [(k, v) for k, v in seen_words.items() if v > 1][:10])
    print('Tier distribution:')
    for k, v in tier_counts.items():
        print(f'  {k}: {v}')

    with open(OUTPUT_JS, 'w', encoding='utf-8') as f:
        f.write('/**\n')
        f.write(f' * 英二+六级 · 全网最高效率一鱼两吃单词速刷表 ({len(dataset):,} 词)\n')
        f.write(' * 来源：08_英二+六级_例句构词版.pdf（四六级有效词频 + 考研有效词频 = 合计）\n')
        f.write(' */\n')
        f.write('window.EN2_CET6_VOCAB = ')
        json.dump(dataset, f, ensure_ascii=False, separators=(',', ':'))
        f.write(';\n')

    print(f'Saved JS to {OUTPUT_JS} ({os.path.getsize(OUTPUT_JS):,} bytes)')


if __name__ == '__main__':
    parse_pdf()
