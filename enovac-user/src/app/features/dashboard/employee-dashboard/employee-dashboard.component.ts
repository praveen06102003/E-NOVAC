
import {
  Component,
  OnInit,
  OnDestroy,
  ChangeDetectorRef
} from '@angular/core';

import { AuthService } from '../../../core/services/auth.services';
import { FoodImageService } from '../../../core/services/food-image.service';

import {
  MenuService,
  MenuItem
} from '../../../core/services/menu.service';

import {
  FoodLikeService,
  FoodLike
} from '../../../core/services/food-like.service';

import { CartService } from '../../../core/services/cart.service';
import { OrderService } from '../../../core/services/order.service';

import { interval, Subscription } from 'rxjs';

export interface OrderItem {
  orderItemId: number;
  menuItemId: number;
  quantity: number;
  unitPrice: number;
  menuItem: {
    foodName: string;
  };
}

export interface EmployeeOrder {
  orderId: number;
  orderDate: string;
  totalAmount: number;
  orderStatus: string;
  orderItems: OrderItem[];
}

@Component({
  selector: 'app-employee-dashboard',
  templateUrl: './employee-dashboard.component.html',
  styleUrls: ['./employee-dashboard.component.scss']
})
export class EmployeeDashboardComponent implements OnInit, OnDestroy {

  employeeName = localStorage.getItem('fullName') || 'Employee';

  todayMenu: MenuItem[] = [];
  yesterdayMenu: MenuItem[] = [];

  isLoading = false;
  isYesterdayLoading = false;

  errorMessage = '';

  activeMenu: 'today' | 'yesterday' | 'likes' | 'orders' = 'today';

  likedMenuItemIds: number[] = [];
  myLikes: FoodLike[] = [];

  orders: EmployeeOrder[] = [];
  isOrdersLoading = false;
  ordersError = '';

  selectedMealTypeId: number | null = null;

  bannerImages: string[] = [
    'assets/food-images/masala-dosa.jpg',
    'assets/food-images/veg-biryani.jpg',
    'assets/food-images/veg-pizza.jpg',
    'assets/food-images/veg-sandwich.jpg',
    'assets/food-images/veg-pasta.jpg',
    'assets/food-images/veg-burger.jpg'
  ];

  currentBannerImage = 0;

  private bannerInterval: any;

  private orderPollingSubscription?: Subscription;
  private menuPollingSubscription?: Subscription;
  private timePollingSubscription?: Subscription;

  bannerImageOne = this.bannerImages[0];
  bannerImageTwo = this.bannerImages[1];

  activeBannerLayer: 'one' | 'two' = 'one';

  constructor(
    private authService: AuthService,
    private menuService: MenuService,
    private foodLikeService: FoodLikeService,
    private cartService: CartService,
    private orderService: OrderService,
    private cdr: ChangeDetectorRef,
    private foodImageService: FoodImageService
  ) {}

  ngOnInit(): void {

    this.loadTodayMenu();
    this.loadMyLikes();
    this.startBannerRotation();

    // Refresh today's menu every 5 seconds
    this.menuPollingSubscription = interval(5000).subscribe(() => {

      if (this.activeMenu === 'today') {

        this.menuService.getTodayMenu().subscribe({
          next: menu => {
            this.todayMenu = [...menu].sort(
              (a, b) => b.menuItemId - a.menuItemId
            );

            this.cdr.detectChanges();
          },
          error: error => {
            console.error('Menu refresh failed:', error);
          }
        });

      }

    });

    // Refresh orders every 5 seconds when Orders section is active
    this.orderPollingSubscription = interval(5000).subscribe(() => {

      if (this.activeMenu === 'orders') {
        this.loadMyOrders();
      }

    });

    // Refresh meal availability and greeting every minute
    this.timePollingSubscription = interval(60000).subscribe(() => {
      this.cdr.detectChanges();
    });

  }

  ngOnDestroy(): void {

    this.orderPollingSubscription?.unsubscribe();
    this.menuPollingSubscription?.unsubscribe();
    this.timePollingSubscription?.unsubscribe();

    if (this.bannerInterval) {
      clearInterval(this.bannerInterval);
    }

  }

  // ==============================
  // BANNER ROTATION
  // ==============================

  startBannerRotation(): void {

    this.bannerInterval = setInterval(() => {

      this.currentBannerImage =
        (this.currentBannerImage + 1) % this.bannerImages.length;

      if (this.activeBannerLayer === 'one') {

        this.bannerImageTwo =
          this.bannerImages[this.currentBannerImage];

        this.activeBannerLayer = 'two';

      } else {

        this.bannerImageOne =
          this.bannerImages[this.currentBannerImage];

        this.activeBannerLayer = 'one';

      }

      this.cdr.detectChanges();

    }, 3000);

  }

  getFoodImage(foodName: string): string {
    return this.foodImageService.getFoodImage(foodName);
  }

  // ==============================
  // MENU LOADING
  // ==============================

  loadTodayMenu(): void {

    this.isLoading = true;
    this.errorMessage = '';

    this.menuService.getTodayMenu().subscribe({

      next: menu => {

        this.todayMenu = [...menu].sort(
          (a, b) => b.menuItemId - a.menuItemId
        );

        this.isLoading = false;

        this.cdr.detectChanges();

      },

      error: error => {

        console.error('Menu loading failed:', error);

        this.errorMessage = "Unable to load today's menu.";

        this.isLoading = false;

      }

    });

  }

  loadYesterdayMenu(): void {

    this.isYesterdayLoading = true;

    this.menuService.getYesterdayMenu().subscribe({

      next: menu => {

        this.yesterdayMenu = [...menu].sort(
          (a, b) => b.menuItemId - a.menuItemId
        );

        this.isYesterdayLoading = false;

        this.cdr.detectChanges();

      },

      error: error => {

        console.error('Yesterday menu loading failed:', error);

        this.isYesterdayLoading = false;

      }

    });

  }

  // ==============================
  // MENU FILTERING
  // ==============================

  get filteredMenu(): MenuItem[] {

    if (this.selectedMealTypeId === null) {
      return [];
    }

    return [...this.todayMenu]
      .filter(item =>
        Number(item.mealTypeId) === this.selectedMealTypeId
      )
      .sort((a, b) => b.menuItemId - a.menuItemId);

  }

  get filteredYesterdayMenu(): MenuItem[] {

    if (this.selectedMealTypeId === null) {
      return [];
    }

    return [...this.yesterdayMenu]
      .filter(item =>
        Number(item.mealTypeId) === this.selectedMealTypeId
      )
      .sort((a, b) => b.menuItemId - a.menuItemId);

  }

  filterMenu(mealTypeId: number): void {

    this.selectedMealTypeId = mealTypeId;

  }

  // ==============================
  // MEAL TIME VALIDATION
  // ==============================

  isMealAvailable(mealTypeId: number): boolean {

    const now = new Date();

    const currentTime =
      now.getHours() * 60 + now.getMinutes();

    const mealTimings: {
      [key: number]: [number, number]
    } = {

      1: [8 * 60 + 30, 11 * 60 + 30], // Breakfast
      2: [12 * 60 , 14 * 60],    // Lunch
      3: [17 * 60, 18 * 60 + 30]     // Evening Snacks

    };

    const timing = mealTimings[mealTypeId];

    if (!timing) {
      return false;
    }

    return currentTime >= timing[0] &&
           currentTime < timing[1];

  }

  getMealAvailabilityMessage(mealTypeId: number): string {

    const messages: { [key: number]: string } = {

      1: 'Breakfast ordering opens at 8:30 AM.',
      2: 'Lunch ordering opens at 12:30 PM.',
      3: 'Evening Snacks ordering opens at 5:00 PM.'

    };

    if (this.isMealAvailable(mealTypeId)) {
      return 'Available for ordering now.';
    }

    return messages[mealTypeId] || 'Ordering is currently closed.';

  }

  // ==============================
  // CART
  // ==============================

  addToCart(item: MenuItem): void {

    // Yesterday's menu is view-only
    if (this.activeMenu !== 'today') {

      alert('You can only order from today\'s menu.');

      return;

    }

    // Check ordering window
    if (!this.isMealAvailable(Number(item.mealTypeId))) {

      alert(
        this.getMealAvailabilityMessage(Number(item.mealTypeId))
      );

      return;

    }

    this.cartService.addToCart(item);

    alert(`${item.foodName} added to cart!`);

  }

  // ==============================
  // GREETING
  // ==============================

  get greeting(): string {

    const hour = new Date().getHours();

    if (hour < 12) {
      return 'Good Morning';
    }

    if (hour < 17) {
      return 'Good Afternoon';
    }

    return 'Good Evening';

  }

  // ==============================
  // NAVIGATION
  // ==============================

  showMenu(
    menu: 'today' | 'yesterday' | 'likes' | 'orders'
  ): void {

    this.activeMenu = menu;

    // Reset selected category when changing menu sections
    this.selectedMealTypeId = null;

    if (
      menu === 'yesterday' &&
      this.yesterdayMenu.length === 0
    ) {

      this.loadYesterdayMenu();

    }

    if (menu === 'likes') {
      this.loadMyLikes();
    }

    if (menu === 'orders') {
      this.loadMyOrders();
    }

  }

  logout(): void {

    this.authService.logout();

    window.location.href = '/login';

  }

  // ==============================
  // LIKES
  // ==============================

  loadMyLikes(): void {

    this.foodLikeService.getMyLikes().subscribe({

      next: likes => {

        this.myLikes = likes;

        this.likedMenuItemIds = likes.map(
          like => Number(like.menuItemId)
        );

        this.cdr.detectChanges();

      },

      error: error => {

        console.error('Unable to load likes:', error);

      }

    });

  }

  toggleLike(menuItemId: number): void {

    const id = Number(menuItemId);

    const isLiked = this.likedMenuItemIds.includes(id);

    const request = isLiked
      ? this.foodLikeService.unlikeFood(id)
      : this.foodLikeService.likeFood(id);

    request.subscribe({

      next: () => {

        if (isLiked) {

          this.likedMenuItemIds =
            this.likedMenuItemIds.filter(x => x !== id);

        } else {

          this.likedMenuItemIds = [
            ...this.likedMenuItemIds,
            id
          ];

        }

        this.loadMyLikes();

      },

      error: error => {

        console.error('Like operation failed:', error);

      }

    });

  }

  // ==============================
  // ORDERS
  // ==============================

  loadMyOrders(): void {

    const employeeId = localStorage.getItem('employeeId');

    this.isOrdersLoading = this.orders.length === 0;
    this.ordersError = '';

    this.orderService.getMyOrders(Number(employeeId)).subscribe({

      next: (orders: EmployeeOrder[]) => {

        this.orders = orders;

        this.isOrdersLoading = false;

        this.cdr.detectChanges();

      },

      error: (error: any) => {

        console.error('Unable to load orders:', error);

        this.ordersError = 'Unable to load your orders.';

        this.isOrdersLoading = false;

      }

    });

  }

  get displayedOrders(): EmployeeOrder[] {

    const ongoing = this.orders.filter(
      order => order.orderStatus !== 'Collected'
    );

    const collected = this.orders
      .filter(order => order.orderStatus === 'Collected')
      .sort((a, b) =>
        new Date(b.orderDate).getTime() -
        new Date(a.orderDate).getTime()
      )
      .slice(0, 3);

    return [...ongoing, ...collected];

  }

}
