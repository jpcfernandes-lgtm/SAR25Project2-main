import { Injectable } from '@angular/core';
import { Router, CanActivate, ActivatedRouteSnapshot, RouterStateSnapshot } from '@angular/router';

@Injectable({
  providedIn: 'root'
})
export class AuthGuard implements CanActivate {
  constructor(private router: Router) { }

  canActivate(
    next: ActivatedRouteSnapshot,
    state: RouterStateSnapshot
  ): boolean {
    const currentUserRaw = localStorage.getItem('currentUser');

    if (!currentUserRaw) {
      this.router.navigate(['/signin']);
      return false;
    }

    try {
      const currentUser = JSON.parse(currentUserRaw) as { token?: string };
      if (!currentUser.token || this.isTokenExpired(currentUser.token)) {
        localStorage.removeItem('currentUser');
        this.router.navigate(['/signin']);
        return false;
      }
    } catch {
      localStorage.removeItem('currentUser');
      this.router.navigate(['/signin']);
      return false;
    }

    return true;
  }

  private isTokenExpired(token: string): boolean {
    const parts = token.split('.');
    if (parts.length !== 3) {
      return true;
    }

    try {
      const payload = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')));
      if (typeof payload.exp !== 'number') {
        return true;
      }

      return Date.now() >= payload.exp * 1000;
    } catch {
      return true;
    }
  }
}
