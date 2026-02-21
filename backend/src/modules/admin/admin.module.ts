import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { AdminService } from './admin.service';
import { AdminController } from './admin.controller';
import { JwtStrategy } from './jwt.strategy';
import { JwtAuthGuard } from './jwt-auth.guard';

@Module({
  imports: [
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.register({
      secret: process.env.JWT_SECRET || 'jwt_super_secret_key_2025_change_in_prod',
      signOptions: { expiresIn: process.env.JWT_EXPIRY || '7d' },
    }),
  ],
  controllers: [AdminController],
  providers: [AdminService, JwtStrategy, JwtAuthGuard],
  exports: [AdminService, JwtAuthGuard],
})
export class AdminModule {}
