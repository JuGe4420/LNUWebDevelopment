import { Component, HostListener } from '@angular/core';

@Component({
  selector: 'app-header',
  standalone: false,
  templateUrl: './header.component.html',
})
export class HeaderComponent {
  isFloating = false;
  isHidden = false;
  private previousScrollY = 0;

  @HostListener('window:scroll')
  onWindowScroll(): void {
    const currentScrollY = window.scrollY;
    this.isFloating = currentScrollY > 82;
    this.isHidden = this.isFloating && currentScrollY > this.previousScrollY;
    this.previousScrollY = currentScrollY;
  }
}
