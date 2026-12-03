import React from 'react';
import { Text, View } from 'react-native';

export function ProductScreen({ route }: { route: { params: { id: string } } }) {
  return (
    <View>
      <Text>Product {route.params.id}</Text>
    </View>
  );
}
