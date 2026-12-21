import { Controller, Get, Param } from '@nestjs/common';
import { SchedulesService } from './schedules.service';

@Controller('schedules')
export class SchedulesController {
  constructor(private readonly schedulesService: SchedulesService) {}

  @Get(':code')
  getScheduleByCode(@Param('code') code: string) {
    return this.schedulesService.getScheduleByCode(code);
  }
}
