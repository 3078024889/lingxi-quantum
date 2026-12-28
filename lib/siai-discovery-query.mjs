function normalizeTopic(value) {
  return value.normalize('NFKC').toLowerCase().replace(/\s+/gu, '');
}

export function discoveryTopicIndex(query, topics) {
  const normalized = normalizeTopic(query);
  return topics.findIndex(topic => normalizeTopic(topic.q) === normalized);
}

export function siaiTopicHref(locale, index) {
  const prefix = locale === 'zh' ? '' : `/${locale}`;
  return `${prefix}/siai#siai-search-ranking-${index}`;
}
