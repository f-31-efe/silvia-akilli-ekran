import type {ContentData,WidgetType} from './types.js';
export function createEmptyContent():ContentData {
  return {announcements:[],photos:[],videos:[],news:[],bellSchedule:[],lessons:[],
    dutyTeachers:[],staff:[],calendarEvents:[],dormMenus:[],dormDuties:[]};
}
export function hasWidgetContent(type:WidgetType,c:ContentData):boolean {
  switch(type) {
    case 'announcements': return c.announcements.some(x=>x.active);
    case 'photos': return c.photos.length>0;
    case 'videos': return c.videos.length>0;
    case 'news': return c.news.some(x=>x.active);
    case 'live-schedule': return c.lessons.length>0;
    case 'duty-teachers': return c.dutyTeachers.length>0;
    case 'staff': return c.staff.length>0;
    case 'calendar': return c.calendarEvents.length>0;
    case 'dorm-menu': return c.dormMenus.some(x=>x.lunch.length>0);
    case 'dorm-duty': return c.dormDuties.length>0;
    case 'special-day': return true;
    case 'custom-panel': return true;
  }
}
