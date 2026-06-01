import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { RouterTestingModule } from '@angular/router/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { of } from 'rxjs';

import { AuctionComponent } from './auction.component';
import { AuctionService } from '../../../../core/services/auction.service';
import { SigninService } from '../../../../core/services/signin.service';
import { SocketService } from '../../../../core/services/socket.service';

describe('AuctionComponent', () => {
  let component: AuctionComponent;
  let fixture: ComponentFixture<AuctionComponent>;
  let mockSocketService: jasmine.SpyObj<SocketService>;

  beforeEach(async () => {
    mockSocketService = jasmine.createSpyObj('SocketService', ['connect', 'disconnect', 'getEvent', 'sendEvent']);
    mockSocketService.getEvent.and.returnValue(of(null));

    await TestBed.configureTestingModule({
      declarations: [ AuctionComponent ],
      imports: [ ReactiveFormsModule, RouterTestingModule ],
      providers: [
        { provide: AuctionService, useValue: { getItems: () => of([]), getUsers: () => of([]), removeItem: () => of({}) } },
        { provide: SigninService, useValue: { token: { username: 'testuser', token: 'tok' }, latitude: 0, longitude: 0, logout: () => {}, logoutFromServer: () => of({}) } },
        { provide: SocketService, useValue: mockSocketService }
      ],
      schemas: [ NO_ERRORS_SCHEMA ]
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(AuctionComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
