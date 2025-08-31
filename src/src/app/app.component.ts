import { Component, OnInit } from '@angular/core';
import { MetatableService, MetatableRule } from './metatable.service';
import { ProfileService } from './profile.service';

@Component({
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css']
})
export class AppComponent implements OnInit {
  title = 'Frontend';
  matchingRules: (MetatableRule & { selected?: boolean; strength?: number })[] = [];
  selectedRulesText: string = '';
  scalesRows: ScaleRow[] = [];
  
  generatedCsvFileName: string | null = null;

  constructor(private metatableService: MetatableService, private profileService: ProfileService) {}

  ngOnInit() {
  this.metatableService.getMatchingRules([]).subscribe(rules => {
    let idCounter = 1; // start generating IDs from 1
    this.matchingRules = rules.map(r => ({
      ...r,
      selected: false,
      strength: 0,
      profileId: idCounter++  // auto-generated unique ID
    }));
  });
}
 
sendSelectedRulesToBackend() {
  const selectedRules = this.matchingRules
    .filter(r => r.selected)
    .map(r => ({
      profileId: r.profileId,     
      ruleNumber: Number(r.ruleNo.replace('Rule', '')),
      strength: r.strength ?? 0
    }));

  if (selectedRules.length === 0) {
    alert('Please select at least one rule.');
    return;
  }

  this.profileService.updateRules(selectedRules).subscribe({
    next: () => alert('Rules updated successfully!'),
    error: err => alert('Error updating rules: ' + (err?.error || err?.message || 'Unknown error'))
  });
}




  updateSelectedRulesText() {
    const selected = this.matchingRules.filter(r => r.selected);
    if (selected.length === 0) {
      this.selectedRulesText = '';
      return;
    }
    this.selectedRulesText = selected.map(r =>
      `Rule ${r.ruleNo}: ${r.condition} | ${r.srcParam} -> ${r.trgParam} | DedupeType: ${r.dedupeType} | MatchCriteria: ${r.matchCriteria} | Strength: ${r.strength ?? 0}`
    ).join('\n');
  }

  onRuleSelectionChange(ruleNo?: any, checked?: boolean) {
    if (ruleNo !== undefined && checked !== undefined) {
      this.matchingRules.forEach(r => {
        if (r.ruleNo === ruleNo) {
          r.selected = checked;
        }
      });
    }
  }

  onAddClick() {
    this.updateSelectedRulesText();
  }

  generateScales() {
    const rows = this.buildScalesRows();
    if (rows.length === 0) {
      alert('Please select at least one rule.');
      return;
    }
    this.scalesRows = rows;
    this.generatedCsvFileName = 'newscales.csv';
    this.exportScalesToCsvAndUpload(this.scalesRows, this.generatedCsvFileName);
  }


   
  saveSelectedRules() {
  const selectedRules = this.matchingRules.filter(r => r.selected);

  if (selectedRules.length === 0) {
    alert('Please select at least one rule to save.');
    return;
  }

   const dtoRules = selectedRules.map(r => ({
    slNo: r.ruleNo,
   condition: r.condition,
    srcParameter: r.srcParam,
    trgParameter: r.trgParam,
    criteria: 'MaxStrength',
    operator: '>=',
    strength: r.strength ?? r.matchCriteria ?? 0,
     checked: true   // ✅ must send this!
  }));

   this.profileService.saveProfiles(dtoRules).subscribe({
    next: () => alert('Profiles saved successfully.'),
     error: err => alert('Failed to save profiles: ' + (err?.error || err?.message || 'Unknown error'))
   });
 }


  // Returns only the first occurrence of each ruleNo
  get uniqueRuleCheckboxes() {
    const seen = new Set();
    return this.matchingRules.filter(rule => {
      if (seen.has(rule.ruleNo)) return false;
      seen.add(rule.ruleNo);
      return true;
    });
  }

  isFirstRuleOccurrence(rule: any, index: number): boolean {
    return this.matchingRules.findIndex(r => r.ruleNo === rule.ruleNo) === index;
  }

isRuleSelected(ruleNo: any): boolean {
  return this.matchingRules.some(r => r.ruleNo === ruleNo && r.selected);
}

  get hasSelectedRules(): boolean {
    return this.matchingRules.some(r => !!r.selected);
  }

  private buildScalesRows(): ScaleRow[] {
    const selectedRows = this.matchingRules.filter(r => this.isRuleSelected(r.ruleNo));
    if (selectedRows.length === 0) return [];

    // Use a single strength per RuleNo (from the first occurrence). If empty/0, fall back to MatchCriteria
    const ruleFirstRowIndex = new Map<string, number>();
    const ruleStrengthMap = new Map<string, number>();
    for (let i = 0; i < this.matchingRules.length; i++) {
      const r = this.matchingRules[i];
      if (!ruleFirstRowIndex.has(r.ruleNo)) {
        ruleFirstRowIndex.set(r.ruleNo, i);
        const s = (typeof r.strength === 'number' && !isNaN(r.strength) && r.strength > 0)
          ? r.strength
          : 0; // Set a default value if r.strength is not valid
        ruleStrengthMap.set(r.ruleNo, s);
      }
    }

    return selectedRows.map(r => {
      const slNo = (r.ruleNo || '').toString().replace(/Rule/i, '').trim();
      const strength = ruleStrengthMap.get(r.ruleNo!) ?? Number(r.matchCriteria || 0);
      return {
        Grade: 'MPC',
        SlNo: slNo,
        Condition: 'and',
        SrcParameter: r.srcParam || '',
        TrgParameter: r.trgParam || '',
        Criteria: 'MaxStrength',
        Operator: '>=',
        Strength: String(strength)
      };
    });
  }
  
  private exportScalesToCsvAndUpload(rows: ScaleRow[], fileName: string) {
    const header = [
      'Grade',
      'SlNo',
      'Condition',
      'SrcParameter',
      'TrgParameter',
      'Criteria',
      'Operator',
      'Strength'
    ];

    const escapeCsv = (value: string) => {
      const v = value ?? '';
      if (/[",\n]/.test(v)) {
        return '"' + v.replace(/"/g, '""') + '"';
      }
      return v;
    };

    const lines = [header.join(',')];
    for (const r of rows) {
      lines.push([
        escapeCsv(r.Grade),
        escapeCsv(r.SlNo),
        escapeCsv(r.Condition),
        escapeCsv(r.SrcParameter),
        escapeCsv(r.TrgParameter),
        escapeCsv(r.Criteria),
        escapeCsv(r.Operator),
        escapeCsv(r.Strength)
      ].join(','));
    }

    const csvContent = '\ufeff' + lines.join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });

    const url = URL.createObjectURL(blob);

    const link = document.createElement('a');
    link.href = url;
    link.download = fileName || 'newscales.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }
  
}

interface ScaleRow {
  Grade: string;
  SlNo: string;
  Condition: string;
  SrcParameter: string;
  TrgParameter: string;
  Criteria: string;
  Operator: string;
  Strength: string;
}

