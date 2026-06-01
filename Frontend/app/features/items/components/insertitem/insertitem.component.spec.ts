import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { RouterTestingModule } from '@angular/router/testing';
import { of } from 'rxjs';

import { InsertitemComponent } from './insertitem.component';
import { InsertitemService } from '../../../../core/services/insertitem.service';
import { SigninService } from '../../../../core/services/signin.service';
import { SocketService } from '../../../../core/services/socket.service';

describe('InsertitemComponent', () => {
  let component: InsertitemComponent;
  let fixture: ComponentFixture<InsertitemComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ InsertitemComponent ],
      imports: [ ReactiveFormsModule, RouterTestingModule ],
      providers: [
        { provide: InsertitemService, useValue: { submitNewItem: () => of({}) } },
        { provide: SigninService, useValue: { token: { username: 'seller', token: 'tok' }, logout: () => {}, logoutFromServer: () => of({}) } },
        { provide: SocketService, useValue: { disconnect: () => {} } }
      ]
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(InsertitemComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
