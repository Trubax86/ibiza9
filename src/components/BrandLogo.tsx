import { useTheme } from '../context/ThemeContext';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showText?: boolean;
  textColor?: string;
  subtitle?: string;
}

const sizeClasses = {
  sm: 'w-8 h-8',
  md: 'w-10 h-10',
  lg: 'w-12 h-12',
  xl: 'w-16 h-16',
};

const textSizeClasses = {
  sm: 'text-lg',
  md: 'text-xl',
  lg: 'text-2xl',
  xl: 'text-3xl',
};

export default function BrandLogo({ 
  size = 'md', 
  showText = true, 
  textColor,
  subtitle 
}: BrandLogoProps) {
  const { isDark } = useTheme();
  
  // Default text color based on theme
  const resolvedTextColor = textColor || (isDark ? 'text-amber-400' : 'text-orange-600');
  
  return (
    <div className="flex items-center gap-2">
      <img 
        src="/icon.png" 
        alt="Ibiza" 
        className={sizeClasses[size]}
      />
      {showText && (
        <div>
          <h1 className={`font-bold ${textSizeClasses[size]} ${resolvedTextColor}`}>{isDark ? 'Ibiza' : 'Ibiza'}</h1>
          {subtitle && (
            <p className={`text-xs ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>{subtitle}</p>
          )}
        </div>
      )}
    </div>
  );
}
