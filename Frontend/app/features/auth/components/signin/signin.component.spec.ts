import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { RouterTestingModule } from '@angular/router/testing';
import { of } from 'rxjs';

import { SigninComponent } from './signin.component';
import { SigninService } from '../../../../core/services/signin.service';
import { SocketService } from '../../../../core/services/socket.service';

describe('SigninComponent', () => {
  let component: SigninComponent;
  let fixture: ComponentFixture<SigninComponent>;

  const signinServiceStub = {
    token: { username: '', token: '' },
    login: () => of({ username: 'u', token: 't' }),
    setToken: (_: any) => {}
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ SigninComponent ],
      imports: [ ReactiveFormsModule, RouterTestingModule ],
      providers: [
        { provide: SigninService, useValue: signinServiceStub },
        { provide: SocketService, useValue: { connect: () => {} } }
      ]
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(SigninComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
