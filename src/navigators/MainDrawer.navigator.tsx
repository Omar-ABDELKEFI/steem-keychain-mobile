/**
 * Main Drawer Navigator
 *
 * Primary navigation with account switching and menu items.
 */

import React from 'react';
import {createDrawerNavigator} from '@react-navigation/drawer';
import {useTheme} from '@/shared/context/theme.context';
import MainStack from './MainStack.navigator';
import DrawerContent from '@/navigators/components/DrawerContent';
import type {DrawerContentComponentProps} from '@react-navigation/drawer';

export interface MainDrawerParamList extends Record<string, object | undefined> {
  MainStack: undefined;
}

const Drawer = createDrawerNavigator<MainDrawerParamList, string>();

const renderCustomDrawerContent = (props: DrawerContentComponentProps): React.ReactElement => (
  <DrawerContent {...props} />
);

const MainDrawer: React.FC = () => {
  const {theme} = useTheme();

  return (
    <Drawer.Navigator
      id="main-drawer"
      drawerContent={renderCustomDrawerContent}
      screenOptions={{
        headerShown: false,
        drawerType: 'front',
        drawerStyle: {
          backgroundColor: theme.card,
          width: 280,
        },
        overlayColor: 'rgba(0, 0, 0, 0.5)',
        sceneStyle: {
          backgroundColor: theme.background,
        },
        swipeEdgeWidth: 50,
      }}>
      <Drawer.Screen name="MainStack" component={MainStack} />
    </Drawer.Navigator>
  );
};

export default MainDrawer;
