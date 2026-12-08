export const count = ledger => ledger.split(/\r?\n/).filter(row => row.trim() === 'accepted').length;

