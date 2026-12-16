export function buildResearchBrief(report) {
  if (!report || report.schema !== 'numina.trading.research-report.v1') {
    throw new TypeError('a Numina research report is required');
  }
  const lines = [
    '# Numina Market Research Brief',
    '',
    '- Generated: ' + report.generatedAt,
    '- Findings with syntactically present source fields: ' + report.sourceFieldsPresentCount,
    '- Unverified findings: ' + report.notVerifiedCount,
    '- Proposals: ' + report.proposals.length,
    '',
    '> Source fields are not proof of source authenticity.',
    '',
    '## Channel status'
  ];
  for (const [channel, result] of Object.entries(report.channels)) {
    lines.push('- ' + channel + ': ' + result.status + ' (' + result.findings.length + ' findings)');
  }
  lines.push('', '## Research proposals');
  if (report.proposals.length === 0) lines.push('No evidence-backed proposals were produced.');
  for (const [index, idea] of report.proposals.entries()) {
    lines.push(
      '',
      '### ' + (index + 1) + '. ' + idea.instrument,
      '- Classification: ' + idea.classification,
      '- Thesis: ' + idea.thesis,
      '- Invalidation: ' + idea.invalidation,
      '- Source: ' + idea.evidence.source,
      '- Observed: ' + idea.evidence.observedAt,
      '- Retrieved: ' + idea.evidence.retrievedAt,
      '- Status: ' + idea.status
    );
  }
  lines.push('', '> Research only. This report does not authorize or execute trades.');
  return lines.join('\n') + '\n';
}
