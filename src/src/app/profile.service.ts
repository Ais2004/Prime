import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class ProfileService {

  private baseUrl = 'http://localhost:8080/api/profiles';  // ✅ only controller path

  constructor(private http: HttpClient) {}

  // Upload CSV Path
  uploadScaleCsvPath(csvPath: string): Observable<any> {
    return this.http.post(`${this.baseUrl}/upload-scale-csv`, { csvPath });
  }

  // Save selected rules (profiles)
  saveProfiles(rules: any[]): Observable<any> {
    return this.http.post(`${this.baseUrl}/save`, rules);  // ✅ now correct
  }

  updateRules(rules: any[]): Observable<any> {
  return this.http.post(`${this.baseUrl}/update-rules`, rules);
}

}

