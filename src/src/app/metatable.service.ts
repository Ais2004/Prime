import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { map } from 'rxjs/operators';

export interface MetatableRule {
  profileId: number;  
  ruleNo: string;
  condition: string;
  srcParam: string;
  trgParam: string;
  dedupeType: string;
  matchCriteria: string;
  nameTmp: string;
  baseLineTypeForAddr: string;
  nullConsiderList: string;
  considerList: string;
  ignoreList: string;
  isToConsiderLast5Digits: string;
  cs1AddrWgt: string;
  cs1HnoWgt: string;
  cs1HnoNullWgt: string;
  baseLineTypeForCs1: string;
  cs1CorrectedValues: string;
  cs2AddrWgt: string;
  cs2HnoWgt: string;
  cs2HnoNullWgt: string;
  baseLineTypeForCs2: string;
  cs2CorrectedValues: string;
  cs3AddrWgt: string;
  cs3HnoWgt: string;
  cs3HnoNullWgt: string;
  baseLineTypeForCs3: string;
  cs3CorrectedValues: string;
  intersectAmongEachComponent: string;
  additionalProps: string;
}

export interface MetaTableColumn {
  sl: string;
  fcbName: string;
  tableName: string;
  dbColumnName: string;
  psxDataType: string;
  displayColumnName: string;
  dedupeType: string;
  isToParticipateInDedupe: string;
  domainValues: string;
  notNull: string;
  validationExpression: string;
}

@Injectable({
  providedIn: 'root'
})
export class MetatableService {

  constructor(private http: HttpClient) { }

  getMatchingRules(selectedParameters: string[]): Observable<MetatableRule[]> {
    return this.http.get('assets/output.csv', { responseType: 'text' }).pipe(
      map(csvText => {
        const allRules = this.parseCsv(csvText);

        // Normalize selected parameters
        const selected = selectedParameters
          .map(p => (p || '').toLowerCase().trim())
          .map(p => this.canonicalize(p))
          .filter(p => !!p) as string[];

        if (selected.length === 0) return allRules;

        // Group by RuleNo
        const groups = new Map<string, MetatableRule[]>();
        allRules.forEach(r => {
          const key = r.ruleNo;
          if (!groups.has(key)) groups.set(key, []);
          groups.get(key)!.push(r);
        });
        // Keep only groups that contain at least one row per selected logical field
        const keptRuleNos: Set<String> = new Set();
        groups.forEach((rows, ruleNo) => {
          const presentLogical = new Set<string>();
          rows.forEach(row => {
            const logical = this.inferLogicalFromRow(row);
            if (logical) presentLogical.add(logical);
            // Also add generic 'equality' for any equality row
            if (Number(row.dedupeType) === 2) presentLogical.add('equality');
          });
          const satisfies = selected.every(s => presentLogical.has(s));
          if (satisfies) keptRuleNos.add(ruleNo);
        });

        // Return only rows whose logical field matches selection, or generic equality if selected
        return allRules
          .filter(r => keptRuleNos.has(r.ruleNo))
          .filter(r => {
            const logical = this.inferLogicalFromRow(r);
            if (!logical) return false;
            if (selected.includes(logical)) return true;
            // If user selected generic equality, include any equality row
            if (selected.includes('equality') && Number(r.dedupeType) === 2) return true;
            return false;
          });
      })
    );
  }
  // Minimal CSV parser tailored for our output.csv (header + comma-separated, rows may end with ';')
  private parseCsv(csvText: string): MetatableRule[] {
    if (!csvText) return [];
    const lines = csvText.split(/\r?\n/).filter(l => l.trim().length > 0);
    if (lines.length === 0) return [];

    const header = lines[0].split(',');
    const rules: MetatableRule[] = [];

    for (let i = 1; i < lines.length; i++) {
      let line = lines[i];
      if (line.endsWith(';')) line = line.slice(0, -1);
      const cols = line.split(',');
      if (cols.length < header.length) continue;

      const get = (name: string): string => {
        const idx = header.indexOf(name);
        return idx >= 0 ? (cols[idx] ?? '').trim() : '';
      };

      rules.push({
        profileId: Number(get('ProfileId')) || 0, 
        ruleNo: get('RuleNo'),
        condition: get('Condition'),
        srcParam: get('SrcParam'),
        trgParam: get('TrgParam'),
        dedupeType: get('DedupeType'),
        matchCriteria: get('MatchCriteria'),
        nameTmp: get('NameTMP'),
        baseLineTypeForAddr: get('BaseLineTypeForAddr'),
        nullConsiderList: get('NullConsiderList'),
        considerList: get('ConsiderList'),
        ignoreList: get('IgnoreList'),
        isToConsiderLast5Digits: get('isToConsiderLast5Digits'),
        cs1AddrWgt: get('Cs1AddrWgt'),
        cs1HnoWgt: get('Cs1HnoWgt'),
        cs1HnoNullWgt: get('Cs1HnoNullWgt'),
        baseLineTypeForCs1: get('BaseLineTypeForCs1'),
        cs1CorrectedValues: get('Cs1CorrectedValues'),
        cs2AddrWgt: get('Cs2AddrWgt'),
        cs2HnoWgt: get('Cs2HnoWgt'),
        cs2HnoNullWgt: get('Cs2HnoNullWgt'),
        baseLineTypeForCs2: get('BaseLineTypeForCs2'),
        cs2CorrectedValues: get('Cs2CorrectedValues'),
        cs3AddrWgt: get('Cs3AddrWgt'),
        cs3HnoWgt: get('Cs3HnoWgt'),
        cs3HnoNullWgt: get('Cs3HnoNullWgt'),
        baseLineTypeForCs3: get('BaseLineTypeForCs3'),
        cs3CorrectedValues: get('Cs3CorrectedValues'),
        intersectAmongEachComponent: get('intersectAmongEachComponent'),
        additionalProps: get('additionalProps')
      });
    }

    return rules;
  }

  private canonicalize(p: string): string {
    const t = p.toLowerCase();
    if (t.includes('name')) return 'name';
    if (t.includes('dob')) return 'dob';
    if (t.includes('phone') || t.includes('mobile')) return 'phone';
    if (t.includes('email')) return 'email';
    if (t.includes('pincode') || t === 'pin' || t.includes('pin ')) return 'pincode';
    if (t.includes('city')) return 'city';
    if (t.includes('address')) return 'address';
    if (t.includes('aadhaar') || t.includes('aadhar')) return 'aadhaar';
    if (t === 'pan' || t.includes(' pan')) return 'pan';
    if (t.includes('passport')) return 'passport';
    if (t.includes('voter')) return 'voterid';
    if (t.includes('equality')) return 'equality';
    return p;
  }

  private inferLogicalFromRow(row: MetatableRule): string {
    const typeNum = Number(row.dedupeType);
    const src = (row.srcParam || '').toLowerCase();
    switch (typeNum) {
      case 0: return 'name';
      case 1: return 'dob';
      case 4: return 'phone';
      case 5: return 'email';
      case 2:
        if (src.includes('aadhaar') || src.includes('aadhar')) return 'aadhaar';
        if (src.includes('passport')) return 'passport';
        if (src.includes('voter')) return 'voterid';
        if (src === 'pan' || src.includes(' pan') || src.includes('pan')) return 'pan';
        return 'equality';
      case 3:
        if (src.includes('pin')) return 'pincode';
        if (src.includes('city') || src.includes('district')) return 'city';
        return 'address';
      default:
        return '';
    }
  }

  private mapParamToDedupeTypes(param: string): number[] {
    const p = (param || '').toLowerCase().trim();
    if (p.includes('name')) return [0];
    if (p.includes('dob') || p.includes('date of birth')) return [1];
    if (p.includes('phone') || p.includes('mobile')) return [4];
    if (p.includes('email')) return [5];
    if (p.includes('address') || p.includes('city') || p.includes('pincode') || p.includes('pin')) return [3];
    if (p.includes('pan') || p.includes('passport') || p.includes('voter') || p.includes('aadhaar') || p.includes('aadhar') || p.includes('equality')) return [2];
    return [];
  }


} 